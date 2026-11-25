import { nonStoredInstanceKey, storedInstanceKey } from './lifecycleEnum';
import { isCompositeKey } from '../getCompositeKey/getCompositeKey';
import { injectableSymbol } from '../getInjectable/getInjectable';
import { injectableSymbol2 } from '../getInjectable2/getInjectable2';
import { instantiationDecoratorToken } from './tokens';
import { CompositeMap } from '../composite-map/composite-map';
import { LruCompositeMap } from '../composite-map/lru-composite-map';
import flow from './fastFlow';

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
    getGlobalInstantiationCallback,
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
          meta: { id: namespacedIdByInjectableMap.get(injectable) },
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
      getGlobalInstantiationCallback(),
    );

    if (!withMeta) {
      return instance;
    }

    return {
      instance,
      meta: { id: namespacedIdByInjectableMap.get(injectable) },
    };
  };

const createMinimalDi = (
  di,
  injectableToBeInstantiated,
  injectingInjectable,
  namespacedIdByInjectableMap,
  getScopedId,
  checkForNonMaybeCardinality,
) => {
  // Closure-captured methods are fixed up-front (the shared ones plus
  // inject*), so user code can detach them — `const { register } = di;
  // register(...)` and similar patterns appear in tests. A
  // class-with-prototype dispatcher would be cheaper to allocate but loses
  // that detach-friendly behavior.
  //
  // Both shapes below are written out as object literals rather than spread
  // from a shared object: spreading an object that has a getter takes V8's
  // slow path, which made building this object several times as costly as
  // the literal, once per instantiation.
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
    return {
      // Shared with the v1 shape below, down to registeredInLocalScopeSubtree:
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

      // The identity of what is being instantiated, for instantiate-code
      // shared across injectables (decorators, reusable factories). `id` is a
      // plain read; the scope pair walks the registration tree per read,
      // hence getters.
      id: injectableToBeInstantiated.id,

      get scopeIds() {
        const ids = getScopedId(registeredInjectable);

        ids.pop();

        return ids;
      },

      get scopedId() {
        return getScopedId(registeredInjectable);
      },

      inject:
        alias =>
        (...params) =>
          di.inject({
            alias,
            instantiationParameters: params,
            injectingInjectable: injectableToBeInstantiated,
          }),

      injectMany:
        alias =>
        (...params) =>
          di.injectMany({
            alias,
            instantiationParameters: params,
            injectingInjectable: injectableToBeInstantiated,
          }),

      injectMaybe: alias => {
        checkForNonMaybeCardinality(alias, injectableToBeInstantiated);

        return (...params) =>
          di.injectMany({
            alias,
            instantiationParameters: params,
            injectingInjectable: injectableToBeInstantiated,
          })[0];
      },

      injectWithMeta:
        alias =>
        (...params) =>
          di.injectWithMeta({
            alias,
            instantiationParameters: params,
            injectingInjectable: injectableToBeInstantiated,
          }),

      injectManyWithMeta:
        alias =>
        (...params) =>
          di.injectManyWithMeta({
            alias,
            instantiationParameters: params,
            injectingInjectable: injectableToBeInstantiated,
          }),

      injectMaybeWithMeta: alias => {
        checkForNonMaybeCardinality(alias, injectableToBeInstantiated);

        return (...params) =>
          di.injectManyWithMeta({
            alias,
            instantiationParameters: params,
            injectingInjectable: injectableToBeInstantiated,
          })[0];
      },
    };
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
  globalInstantiationCallback,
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

  const isV2 = injectableToBeInstantiated.aliasType === injectableSymbol2;

  // No global callback installed — the dominant case. Call straight through,
  // keeping the path free of the adapter closure, the rest-args array and the
  // namespaced-id lookup the callback needs.
  if (!globalInstantiationCallback) {
    // New-style injectable2: curried (di) => (...params) => instance
    if (isV2) {
      return decorated(minimalDi)(...instantiationParameters);
    }

    // Old-style: (di, ...params) => instance
    return decorated(minimalDi, ...instantiationParameters);
  }

  // Both shapes are handed to the callback as (di, ...params) => instance, so
  // a callback never has to care which it is wrapping.
  const toBeInstantiated = isV2
    ? (di, ...args) => decorated(di)(...args)
    : decorated;

  // Memoized at registration, rather than walking the registration tree per
  // instantiation. Keyed on `target` for the same reason the decorators are:
  // an imperative override is a stand-in that was never registered and so has
  // no entry of its own, and should report the identity it stands in for.
  return globalInstantiationCallback(
    minimalDi,
    namespacedIdByInjectableMap.get(target),
    toBeInstantiated,
    instantiationParameters,
  );
};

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
  globalInstantiationCallback,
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
        )}", but illegally to singletons, instantiationParameters were provided: "${instantiationParameters}".`,
      );
    }

    const minimalDi = createMinimalDi(
      di,
      injectableToBeInstantiated,
      injectingInjectable,
      namespacedIdByInjectableMap,
      getScopedId,
      checkForNonMaybeCardinality,
    );

    const newInstance = instantiate(
      di,
      injectableToBeInstantiated,
      minimalDi,
      instantiationParameters,
      getApplicableDecorators,
      namespacedIdByInjectableMap,
      globalInstantiationCallback,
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
    );

    return instantiate(
      di,
      injectableToBeInstantiated,
      minimalDi,
      instantiationParameters,
      getApplicableDecorators,
      namespacedIdByInjectableMap,
      globalInstantiationCallback,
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
      );

      const newInstance = instantiate(
        di,
        injectableToBeInstantiated,
        minimalDi,
        instantiationParameters,
        getApplicableDecorators,
        namespacedIdByInjectableMap,
        globalInstantiationCallback,
      );

      instancesByInjectableMap.set(cacheKey, newInstance);
      return newInstance;
    }
    // existing is a CompositeMap (mixed usage path) — fall through.
  }

  // keyedSingleton / custom lifecycle: full key resolution + cache check.
  const minimalDi = createMinimalDi(
    di,
    injectableToBeInstantiated,
    injectingInjectable,
    namespacedIdByInjectableMap,
    getScopedId,
    checkForNonMaybeCardinality,
  );

  const instanceKey = injectableToBeInstantiated.lifecycle.getInstanceKey(
    minimalDi,
    ...instantiationParameters,
  );

  const instanceCompositeKey = isCompositeKey(instanceKey)
    ? instanceKey.keys
    : [instanceKey];

  let existingMap = instancesByInjectableMap.get(cacheKey);

  // Mixed-usage migration: only v2-default injectables can have arrived
  // here with an instance in the slot (from a prior no-args call). For
  // every other keyedSingleton, the slot is either undefined or a
  // CompositeMap, so skip the structural check.
  if (
    injectableToBeInstantiated.lifecycle._isV2DefaultLifecycle &&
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

  const newInstance = instantiate(
    di,
    injectableToBeInstantiated,
    minimalDi,
    instantiationParameters,
    getApplicableDecorators,
    namespacedIdByInjectableMap,
    globalInstantiationCallback,
  );

  if (instanceCompositeKey[0] !== nonStoredInstanceKey) {
    ensureInstanceMap(instancesByInjectableMap, cacheKey).set(
      instanceCompositeKey,
      newInstance,
    );
  }

  return newInstance;
};
