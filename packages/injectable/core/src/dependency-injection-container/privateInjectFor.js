import { nonStoredInstanceKey, storedInstanceKey } from './lifecycleEnum';
import { isCompositeKey } from '../getCompositeKey/getCompositeKey';
import { injectableSymbol } from '../getInjectable/getInjectable';
import { injectableSymbol2 } from '../getInjectable2/getInjectable2';
import { instantiationDecoratorToken } from './tokens';
import { CompositeMap } from '../composite-map/composite-map';
import { LruCompositeMap } from '../composite-map/lru-composite-map';
import flow from './fastFlow';
import { instantiateUnderGlobalInstantiationCallbacks } from './globalInstantiationCallbacks';

// Pre-allocated key for singleton instance lookup — avoids array creation per inject()
const singletonCompositeKey = [storedInstanceKey];

// Detects the keyedSingleton storage shape. Singletons (and v2-default
// injectables that have only ever been called without args) store the
// instance directly; keyedSingleton with-args storage uses a CompositeMap.
export const isCompositeStorage = stored =>
  stored instanceof CompositeMap || stored instanceof LruCompositeMap;

export const privateInjectFor =
  ({
    getInjectablesToInject,
    injectableSet,
    alreadyInjected,
    overridingInjectables,
    instancesByInjectableMap,
    getDi,
    checkForNoMatches,
    checkForTooManyMatches,
    checkForSideEffects,
    checkForAbstractToken,
    checkForNonMaybeCardinality,
    namespacedIdByInjectableMap,
    getNamespacedId,
    getScopedId,
    getApplicableDecorators,
    ofContainer,
    getGlobalInstantiationCallbacks,
  }) =>
  ({ withMeta }) =>
  ({ alias, instantiationParameters, injectingInjectable }) => {
    const di = getDi();

    let originalInjectable;

    // Fast path: alias is itself an injectable (the dominant case — every
    // call from privateInjectMany lands here because it iterates resolved
    // injectables). Skip getRelatedInjectables (which would allocate a
    // single-element [alias] array), the single-match/no-match validators,
    // and the abstract-token check (injectables are never abstract).
    const aliasType = alias.aliasType;

    if (aliasType === injectableSymbol || aliasType === injectableSymbol2) {
      if (!injectableSet.has(alias)) {
        // Reuse the existing throw with the same wording as the token path.
        checkForNoMatches([], alias, injectingInjectable);
      }
      originalInjectable = alias;
    } else {
      checkForAbstractToken(alias, injectingInjectable);

      // For a token bound to scope, only the contributions that are there
      // for the injecting party.
      const relatedInjectables = getInjectablesToInject(
        alias,
        injectingInjectable,
      );

      checkForTooManyMatches(relatedInjectables, alias, injectingInjectable);
      checkForNoMatches(relatedInjectables, alias, injectingInjectable);

      originalInjectable = relatedInjectables[0];
    }

    alreadyInjected.add(originalInjectable);

    const injectable =
      overridingInjectables.size > 0
        ? overridingInjectables.get(originalInjectable) || originalInjectable
        : originalInjectable;

    checkForSideEffects(injectable, injectingInjectable);

    // Backward compat: old-style singletons tolerated `inject(alias, undefined)`.
    // Normalize all-undefined args to [] so fast-path and singleton guard behave
    // as if no parameter was supplied.
    if (
      injectable.aliasType !== injectableSymbol2 &&
      injectable.lifecycle.id === 'singleton' &&
      instantiationParameters.length > 0 &&
      instantiationParameters.every(p => p === undefined)
    ) {
      instantiationParameters = [];
    }

    // Fast path: singleton cache hit — avoid creating minimalDi entirely.
    // The stored value is one of:
    //   - undefined: nothing cached yet
    //   - CompositeMap / LruCompositeMap: keyedSingleton cache, look up by
    //     singletonCompositeKey for a no-args call
    //   - any other value: instance directly (singleton lifecycle, or v2
    //     default lifecycle that has only ever been called with no args)
    //
    // We dispatch on lifecycle.id first so plain singletons (the dominant
    // case) skip the instanceof checks entirely; only keyedSingleton-shaped
    // lifecycles fall through to the structural check.
    if (instantiationParameters.length === 0) {
      const stored = instancesByInjectableMap.get(
        injectable.overriddenInjectable || injectable,
      );

      let existingInstance;

      if (injectable.lifecycle.id === 'singleton') {
        existingInstance = stored;
      } else if (isCompositeStorage(stored)) {
        existingInstance = stored.get(singletonCompositeKey);
      } else {
        existingInstance = stored;
      }

      // Compared with undefined, not by truthiness: an instance can be
      // anything, false, zero, an empty string or null included. Only
      // `undefined` is not remembered: a factory that returns nothing is
      // called again each time, which code written as an action relies on.
      if (existingInstance !== undefined) {
        if (!withMeta) {
          return existingInstance;
        }

        return {
          instance: existingInstance,
          meta: { id: namespacedIdByInjectableMap.get(originalInjectable) },
        };
      }
    }

    const instance = getInstance(
      di,
      injectable,
      instantiationParameters,
      instancesByInjectableMap,
      injectingInjectable,
      namespacedIdByInjectableMap,
      getNamespacedId,
      getScopedId,
      getApplicableDecorators,
      checkForNonMaybeCardinality,
      ofContainer,
      getGlobalInstantiationCallbacks(),
    );

    if (!withMeta) {
      return instance;
    }

    return {
      instance,
      meta: { id: namespacedIdByInjectableMap.get(originalInjectable) },
    };
  };

const createMinimalDi = (
  di,
  injectableToBeInstantiated,
  injectingInjectable,
  namespacedIdByInjectableMap,
  getScopedId,
  checkForNonMaybeCardinality,
  ofContainer,
) => {
  // Closure-captured methods are fixed up-front (the shared ones plus
  // inject*), so user code can detach them — `const { register } = di;
  // register(...)` and similar patterns appear in tests.
  //
  // The v1 shape below is an object literal. The v2 shape is made by a
  // constructor, in `createMinimalDi2ClassFor`: keep the lists of the members
  // the two share in step.
  const register = (...injectables) => {
    di.register({
      injectables,
      context: [{ injectable: injectableToBeInstantiated }],
      source: injectableToBeInstantiated,
    });
  };

  const deregister = (...injectables) => {
    di.deregister({
      injectables,
      context: [{ injectable: injectableToBeInstantiated }],
      source: injectableToBeInstantiated,
    });
  };

  // Computed once per call, up front: the getter it used to be was read once
  // per call too, when the shared object was spread.
  const injectingNamespacedId =
    namespacedIdByInjectableMap.get(injectingInjectable);

  const lastColon = injectingNamespacedId
    ? injectingNamespacedId.lastIndexOf(':')
    : -1;

  const sourceNamespace =
    lastColon > 0 ? injectingNamespacedId.slice(0, lastColon) : undefined;

  const purge = (alias, ...keyParts) =>
    di.scopedPurge(injectableToBeInstantiated, alias, ...keyParts);

  const registeredInLocalScope = alias =>
    di.registeredInScopeOf(injectableToBeInstantiated, alias);

  const registeredInLocalScopeSubtree = alias =>
    di.registeredInSubtreeOf(injectableToBeInstantiated, alias);

  if (injectableToBeInstantiated.aliasType === injectableSymbol2) {
    // An imperative override (di.override / di.earlyOverride) instantiates a
    // stand-in object that was never registered; the registration tree only
    // knows the original, so the scope walk starts from it.
    const registeredInjectable =
      injectableToBeInstantiated.overriddenInjectable ||
      injectableToBeInstantiated;

    // V2 minimalDi: inject/injectMany/etc are factory-returning. Each method
    // is inlined directly against `di` (no minimalInject* intermediary) so
    // we don't allocate four extra closures per minimalDi just to forward.
    // The `di` of an injectable2 is made by a constructor, so that the
    // members of mixins, which are on its prototype, are there without
    // anything being done here for each instantiation.
    return new MinimalDi2(
      di,
      ofContainer.forDis,
      register,
      deregister,
      sourceNamespace,
      purge,
      registeredInLocalScope,
      registeredInLocalScopeSubtree,
      injectableToBeInstantiated,
      registeredInjectable,
      checkForNonMaybeCardinality,
    );
  }

  // V1 minimalDi: inject/injectMany/etc return instances directly.
  const minimalInject = (alias, ...args) =>
    di.inject({
      alias,
      instantiationParameters: args,
      injectingInjectable: injectableToBeInstantiated,
    });

  const minimalInjectMany = (alias, ...args) =>
    di.injectMany({
      alias,
      instantiationParameters: args,
      injectingInjectable: injectableToBeInstantiated,
    });

  const minimalInjectWithMeta = (alias, ...args) =>
    di.injectWithMeta({
      alias,
      instantiationParameters: args,
      injectingInjectable: injectableToBeInstantiated,
    });

  const minimalInjectManyWithMeta = (alias, ...args) =>
    di.injectManyWithMeta({
      alias,
      instantiationParameters: args,
      injectingInjectable: injectableToBeInstantiated,
    });

  return {
    // Shared with the v2 shape above, down to registeredInLocalScopeSubtree:
    // keep the two lists in step.
    register,
    deregister,
    sourceNamespace,
    hasRegistrations: di.hasRegistrations,
    getNumberOfRegistrations: di.getNumberOfRegistrations,
    getNumberOfInstances: di.getNumberOfInstances,
    purge,
    registeredInLocalScope,
    registeredInLocalScopeSubtree,

    inject: minimalInject,
    injectMany: minimalInjectMany,
    injectWithMeta: minimalInjectWithMeta,
    injectManyWithMeta: minimalInjectManyWithMeta,

    injectFactory:
      alias =>
      (...params) =>
        minimalInject(alias, ...params),
  };
};

const instantiate = (
  di,
  injectableToBeInstantiated,
  minimalDi,
  instantiationParameters,
  getApplicableDecorators,
  namespacedIdByInjectableMap,
  globalInstantiationCallbacks,
) => {
  // No global callbacks installed — the dominant case. Call straight through,
  // keeping the path free of the closures and the namespaced-id lookup the
  // callbacks need.
  if (!globalInstantiationCallbacks) {
    return instantiateDecorated(
      injectableToBeInstantiated,
      minimalDi,
      instantiationParameters,
      getApplicableDecorators,
    );
  }

  return instantiateUnderCallbacks(
    injectableToBeInstantiated,
    minimalDi,
    instantiationParameters,
    getApplicableDecorators,
    namespacedIdByInjectableMap,
    globalInstantiationCallbacks,
  );
};

// A function of its own, apart from `instantiate`: the closure below captures
// the parameters, and a function holding such a closure allocates a context
// for them on every call, whether the closure is created or not. Left in
// `instantiate`, that cost every instantiation ~6% with no callback installed.
const instantiateUnderCallbacks = (
  injectableToBeInstantiated,
  minimalDi,
  instantiationParameters,
  getApplicableDecorators,
  namespacedIdByInjectableMap,
  globalInstantiationCallbacks,
) =>
  instantiateUnderGlobalInstantiationCallbacks(
    globalInstantiationCallbacks,
    // Memoized at registration, rather than walking the registration tree per
    // instantiation. Keyed on what an imperative override stands in for, as
    // the decorators are: the override is a stand-in that was never
    // registered and so has no entry of its own, and should report the
    // identity it stands in for.
    namespacedIdByInjectableMap.get(
      injectableToBeInstantiated.overriddenInjectable ||
        injectableToBeInstantiated,
    ),
    // The decorators are resolved within the callbacks too: instantiating them
    // is part of instantiating this injectable, so what goes wrong there is
    // told with its id.
    () =>
      instantiateDecorated(
        injectableToBeInstantiated,
        minimalDi,
        instantiationParameters,
        getApplicableDecorators,
      ),
  );

const instantiateDecorated = (
  injectableToBeInstantiated,
  minimalDi,
  instantiationParameters,
  getApplicableDecorators,
) => {
  // Decorators always look up against the original injectable so that an
  // imperative override (di.override / di.earlyOverride) is wrapped by any
  // decorators registered against the original target — composing decorators
  // rely on this.
  const target =
    injectableToBeInstantiated.overriddenInjectable ||
    injectableToBeInstantiated;

  const decorators = getApplicableDecorators({
    decoratorToken: instantiationDecoratorToken,
    target,
    injectingInjectable: injectableToBeInstantiated,
  });

  const decorated =
    decorators.length === 0
      ? injectableToBeInstantiated.instantiate
      : flow(...decorators)(injectableToBeInstantiated.instantiate);

  // New-style injectable2: curried (di) => (...params) => instance
  if (injectableToBeInstantiated.aliasType === injectableSymbol2) {
    return decorated(minimalDi)(...instantiationParameters);
  }

  // Old-style: (di, ...params) => instance
  return decorated(minimalDi, ...instantiationParameters);
};

// How many parameters there were, for an error: not what they were, as an
// error is seen by whatever it passes through, global instantiation
// callbacks included, and a parameter may be a secret.
const describeNumberOfParameters = numberOfParameters =>
  numberOfParameters === 1
    ? '1 instantiation parameter was'
    : `${numberOfParameters} instantiation parameters were`;

const ensureInstanceMap = (instancesByInjectableMap, key) => {
  let instanceMap = instancesByInjectableMap.get(key);

  if (!instanceMap) {
    instanceMap = new CompositeMap();
    instancesByInjectableMap.set(key, instanceMap);
  }

  return instanceMap;
};

const getInstance = (
  di,
  injectableToBeInstantiated,
  instantiationParameters,
  instancesByInjectableMap,
  injectingInjectable,
  namespacedIdByInjectableMap,
  getNamespacedId,
  getScopedId,
  getApplicableDecorators,
  checkForNonMaybeCardinality,
  ofContainer,
  globalInstantiationCallbacks,
) => {
  const cacheKey =
    injectableToBeInstantiated.overriddenInjectable ||
    injectableToBeInstantiated;

  const lifecycleId = injectableToBeInstantiated.lifecycle.id;

  // Singleton: fast path in privateInjectFor already checked cache and missed.
  // Skip redundant getInstanceKey + cache check — go straight to instantiation.
  if (lifecycleId === 'singleton') {
    if (instantiationParameters.length > 0) {
      throw new Error(
        `Tried to inject singleton "${getNamespacedId(
          injectableToBeInstantiated,
        )}" from "${getNamespacedId(
          injectingInjectable,
        )}", but illegally to singletons, ${describeNumberOfParameters(
          instantiationParameters.length,
        )} provided.`,
      );
    }

    const minimalDi = createMinimalDi(
      di,
      injectableToBeInstantiated,
      injectingInjectable,
      namespacedIdByInjectableMap,
      getScopedId,
      checkForNonMaybeCardinality,
      ofContainer,
    );

    const newInstance = instantiate(
      di,
      injectableToBeInstantiated,
      minimalDi,
      instantiationParameters,
      getApplicableDecorators,
      namespacedIdByInjectableMap,
      globalInstantiationCallbacks,
    );

    // Singletons store the instance directly in the map — no per-injectable
    // CompositeMap wrapper. Saves ~5 object allocations per first-inject.
    instancesByInjectableMap.set(cacheKey, newInstance);

    return newInstance;
  }

  // Transient: never cached — skip key resolution, cache check, and cache store.
  if (lifecycleId === 'transient') {
    const minimalDi = createMinimalDi(
      di,
      injectableToBeInstantiated,
      injectingInjectable,
      namespacedIdByInjectableMap,
      getScopedId,
      checkForNonMaybeCardinality,
      ofContainer,
    );

    return instantiate(
      di,
      injectableToBeInstantiated,
      minimalDi,
      instantiationParameters,
      getApplicableDecorators,
      namespacedIdByInjectableMap,
      globalInstantiationCallbacks,
    );
  }

  // V2-default + no-args fast path: behaves like a singleton. Skip
  // getInstanceKey + key-array allocation + CompositeMap allocation. The
  // instance is stored directly under cacheKey, matching the singleton
  // shape. If the same v2 injectable is later called with args (rare mixed
  // usage), the keyedSingleton path below migrates the existing instance
  // into a CompositeMap under singletonCompositeKey before adding the new
  // keyed entry.
  if (
    instantiationParameters.length === 0 &&
    injectableToBeInstantiated.lifecycle._isV2DefaultLifecycle
  ) {
    const existing = instancesByInjectableMap.get(cacheKey);

    if (!isCompositeStorage(existing)) {
      const minimalDi = createMinimalDi(
        di,
        injectableToBeInstantiated,
        injectingInjectable,
        namespacedIdByInjectableMap,
        getScopedId,
        checkForNonMaybeCardinality,
        ofContainer,
      );

      const newInstance = instantiate(
        di,
        injectableToBeInstantiated,
        minimalDi,
        instantiationParameters,
        getApplicableDecorators,
        namespacedIdByInjectableMap,
        globalInstantiationCallbacks,
      );

      instancesByInjectableMap.set(cacheKey, newInstance);
      return newInstance;
    }
    // existing is a CompositeMap (mixed usage path) — fall through.
  }

  // keyedSingleton / custom lifecycle: key resolution + cache check.
  //
  // For the default lifecycle of an injectable2 the key is the parameters
  // themselves, so it needs neither a call to getInstanceKey nor a `di` to
  // give it: the `di` is made only when there is something to instantiate,
  // and an instance that is remembered is found with no allocation at all. A
  // lifecycle with a getInstanceKey of its own is given a `di`, which it may
  // use for the key.
  const isV2DefaultLifecycle =
    injectableToBeInstantiated.lifecycle._isV2DefaultLifecycle === true;

  let minimalDi;
  let instanceCompositeKey;

  if (isV2DefaultLifecycle) {
    instanceCompositeKey =
      instantiationParameters.length === 0
        ? singletonCompositeKey
        : instantiationParameters;
  } else {
    // A `di` is nothing but what it was made for: the injectable, and the
    // party injecting it, which its `sourceNamespace` is of. So the one given
    // for telling the key is made once for the two and kept, instead of anew
    // for each inject, which for an instance that is remembered was all the
    // making there was. An instantiation is still given a `di` of its own.
    const injectingId = namespacedIdByInjectableMap.get(injectingInjectable);

    let disForKeys = ofContainer.disForKeysByInjectable.get(
      injectableToBeInstantiated,
    );

    if (disForKeys === undefined) {
      disForKeys = new Map();

      ofContainer.disForKeysByInjectable.set(
        injectableToBeInstantiated,
        disForKeys,
      );
    }

    let diForKey = disForKeys.get(injectingId);

    if (diForKey === undefined) {
      diForKey = createMinimalDi(
        di,
        injectableToBeInstantiated,
        injectingInjectable,
        namespacedIdByInjectableMap,
        getScopedId,
        checkForNonMaybeCardinality,
        ofContainer,
      );

      disForKeys.set(injectingId, diForKey);
    }

    const instanceKey = injectableToBeInstantiated.lifecycle.getInstanceKey(
      diForKey,
      ...instantiationParameters,
    );

    instanceCompositeKey = isCompositeKey(instanceKey)
      ? instanceKey.keys
      : [instanceKey];
  }

  let existingMap = instancesByInjectableMap.get(cacheKey);

  // Mixed-usage migration: only v2-default injectables can have arrived
  // here with an instance in the slot (from a prior no-args call). For
  // every other keyedSingleton, the slot is either undefined or a
  // CompositeMap, so skip the structural check.
  if (
    isV2DefaultLifecycle &&
    existingMap !== undefined &&
    !isCompositeStorage(existingMap)
  ) {
    const previousInstance = existingMap;
    existingMap = new CompositeMap();
    existingMap.set(singletonCompositeKey, previousInstance);
    instancesByInjectableMap.set(cacheKey, existingMap);
  }

  const existingInstance = existingMap?.get(instanceCompositeKey);

  if (existingInstance !== undefined) {
    return existingInstance;
  }

  if (minimalDi === undefined) {
    minimalDi = createMinimalDi(
      di,
      injectableToBeInstantiated,
      injectingInjectable,
      namespacedIdByInjectableMap,
      getScopedId,
      checkForNonMaybeCardinality,
      ofContainer,
    );
  }

  const newInstance = instantiate(
    di,
    injectableToBeInstantiated,
    minimalDi,
    instantiationParameters,
    getApplicableDecorators,
    namespacedIdByInjectableMap,
    globalInstantiationCallbacks,
  );

  if (instanceCompositeKey[0] !== nonStoredInstanceKey) {
    ensureInstanceMap(instancesByInjectableMap, cacheKey).set(
      instanceCompositeKey,
      newInstance,
    );
  }

  return newInstance;
};

// What a `di` keeps under keys of its own, for the getters on the prototype,
// which every `di` shares: the injectable as it was registered, for its
// identity, and what is of its container, for the scope walk and the mixins.
const registeredInjectableKey = Symbol('registered-injectable');
const ofContainerKey = Symbol('of-container');

// The names a `di` of an injectable2 has of its own, which a mixin cannot
// take.
export const namesOfMinimalDi2 = new Set([
  'register',
  'deregister',
  'sourceNamespace',
  'hasRegistrations',
  'getNumberOfRegistrations',
  'getNumberOfInstances',
  'purge',
  'registeredInLocalScope',
  'registeredInLocalScopeSubtree',
  'id',
  'scopeIds',
  'scopedId',
  'inject',
  'injectMany',
  'injectMaybe',
  'injectWithMeta',
  'injectManyWithMeta',
  'injectMaybeWithMeta',
]);

// The constructor of the `di` an injectable2 is instantiated with. One, with
// one prototype, for every container: were there one for each, the `di`s of
// different containers would differ in shape, and code reading `di.inject`
// that had seen several containers, as code under test has, would read it
// the slow way.
//
// A constructor instead of an object literal for two reasons. The two getters
// of identity are on the prototype, shared, where a literal defined them anew
// for each `di`, which made up about half of what making one cost. And the
// members of mixins are getters on that same prototype, so a `di` has them
// without being given them.
//
// V2 minimalDi: inject/injectMany/etc are factory-returning. Each method is
// written directly against `di` (no minimalInject* intermediary) so we don't
// allocate extra closures per minimalDi just to forward.
export function MinimalDi2(
  di,
  ofContainerForDis,
  register,
  deregister,
  sourceNamespace,
  purge,
  registeredInLocalScope,
  registeredInLocalScopeSubtree,
  injectableToBeInstantiated,
  registeredInjectable,
  checkForNonMaybeCardinality,
) {
  // Shared with the v1 shape, down to registeredInLocalScopeSubtree: keep the
  // two lists in step.
  this.register = register;
  this.deregister = deregister;
  this.sourceNamespace = sourceNamespace;
  this.hasRegistrations = di.hasRegistrations;
  this.getNumberOfRegistrations = di.getNumberOfRegistrations;
  this.getNumberOfInstances = di.getNumberOfInstances;
  this.purge = purge;
  this.registeredInLocalScope = registeredInLocalScope;
  this.registeredInLocalScopeSubtree = registeredInLocalScopeSubtree;

  // The identity of what is being instantiated, for instantiate-code shared
  // across injectables (decorators, reusable factories). `id` is a plain
  // read; the scope pair walks the registration tree per read, hence getters,
  // on the prototype below.
  this.id = injectableToBeInstantiated.id;
  this[registeredInjectableKey] = registeredInjectable;
  this[ofContainerKey] = ofContainerForDis;

  this.inject =
    alias =>
    (...params) =>
      di.inject({
        alias,
        instantiationParameters: params,
        injectingInjectable: injectableToBeInstantiated,
      });

  this.injectMany =
    alias =>
    (...params) =>
      di.injectMany({
        alias,
        instantiationParameters: params,
        injectingInjectable: injectableToBeInstantiated,
      });

  this.injectMaybe = alias => {
    checkForNonMaybeCardinality(alias, injectableToBeInstantiated);

    return (...params) =>
      di.injectMany({
        alias,
        instantiationParameters: params,
        injectingInjectable: injectableToBeInstantiated,
      })[0];
  };

  this.injectWithMeta =
    alias =>
    (...params) =>
      di.injectWithMeta({
        alias,
        instantiationParameters: params,
        injectingInjectable: injectableToBeInstantiated,
      });

  this.injectManyWithMeta =
    alias =>
    (...params) =>
      di.injectManyWithMeta({
        alias,
        instantiationParameters: params,
        injectingInjectable: injectableToBeInstantiated,
      });

  this.injectMaybeWithMeta = alias => {
    checkForNonMaybeCardinality(alias, injectableToBeInstantiated);

    return (...params) =>
      di.injectManyWithMeta({
        alias,
        instantiationParameters: params,
        injectingInjectable: injectableToBeInstantiated,
      })[0];
  };
}

const prototypeOfMinimalDi2 = {};

Object.defineProperty(prototypeOfMinimalDi2, 'scopeIds', {
  get() {
    const ids = this[ofContainerKey].getScopedId(this[registeredInjectableKey]);

    ids.pop();

    return ids;
  },
});

Object.defineProperty(prototypeOfMinimalDi2, 'scopedId', {
  get() {
    return this[ofContainerKey].getScopedId(this[registeredInjectableKey]);
  },
});

MinimalDi2.prototype = prototypeOfMinimalDi2;

// Makes a name a member of every `di` of an injectable2, read from the mixins
// of the container the `di` is of: the prototype is shared by all containers,
// and each has registered mixins of its own. In a container that has no
// member of that name, reading it gives undefined, as for any name.
//
// A getter, calling the member with the `di` it is read from: the member then
// acts as the party whose `di` that is, and can be taken off the `di` and
// called later, as its other members can.
export const makeNameAMemberOfMinimalDi2 = name => {
  if (namesMadeMembersOfMinimalDi2.has(name)) {
    return;
  }

  Object.defineProperty(prototypeOfMinimalDi2, name, {
    get() {
      const member = this[ofContainerKey].getMemberOfMixin(name);

      return member === undefined ? undefined : member(this);
    },
  });

  namesMadeMembersOfMinimalDi2.add(name);
};

// The names made members above, to tell them from a name put on the
// prototype by something else: whoever holds a `di` can reach the prototype,
// and a getter put there is called with the `di` of whoever reads it.
const namesMadeMembersOfMinimalDi2 = new Set();

// Whether a name is on the prototype every `di` of an injectable2 shares, put
// there by something other than a container. Making it a member then would
// keep what was put there, handing the `di` of each reader to it.
export const isNamePutOnMinimalDi2ByAnother = name =>
  Object.prototype.hasOwnProperty.call(prototypeOfMinimalDi2, name) &&
  !namesMadeMembersOfMinimalDi2.has(name) &&
  !namesOfMinimalDi2.has(name);
