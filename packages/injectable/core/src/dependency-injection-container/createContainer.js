import {
  privateInjectFor,
  makeNameAMemberOfMinimalDi2,
  namesOfMinimalDi2,
} from './privateInjectFor';
import { diMixinSymbol } from '../getDiMixin/getDiMixin';
import { withInjectionDecoratorsFor } from './withInjectionDecoratorsFor';
import { privateInjectManyFor as nonDecoratedPrivateInjectManyFor } from './privateInjectManyFor';
import { registerFor, registerSingleFor } from './register';
import { purgeInstancesFor, purgeStoredInstancesFor } from './purgeInstances';
import { deregisterFor } from './deregister';
import { overrideFor, unoverrideFor } from './override';
import { getNamespacedIdFor } from './getNamespacedIdFor';
import { getScopedIdFor } from './getScopedIdFor';
import { checkForNoMatchesFor } from './checkForNoMatchesFor';
import { checkForTooManyMatchesFor } from './checkForTooManyMatches';
import { checkForSideEffectsFor } from './checkForSideEffectsFor';
import { checkForAbstractTokenFor } from './checkForAbstractTokenFor';
import { checkForNonMaybeCardinalityFor } from './checkForNonMaybeCardinalityFor';
import { checkForUndeclaredConsumptionFor } from './checkForUndeclaredConsumptionFor';
import { validateFor } from './validate';
import {
  getInjectablesToInjectFor,
  getRelatedInjectablesFor,
} from './getRelatedInjectablesFor';
import { earlyOverrideFor, earlyOverride2For } from './early-override';
import {
  injectionDecoratorToken,
  instancePurgeCallbackToken,
  preInjectCallbackToken,
} from './tokens';
import { withPreInjectCallbacksFor } from './withPreInjectCallbacksFor';
import { isRelatedToToken } from './getRelatedTokens';
import { firePurgeCallbacksFor } from './firePurgeCallbacksFor';
import { getApplicableDecoratorsFor } from './getApplicableDecoratorsFor';
import { injectionTokenResolutionFor } from './injectionTokenResolutionFor';
import { isCompositeStorage } from './privateInjectFor';
import { scopeBindingFor } from './scopeBinding';

// Folds the installed global instantiation callbacks into one function with
// the same shape, each wrapping the next and the last wrapping the real
// instantiation. First added is outermost.
//
// Folded once per add/dispose rather than per instantiation, so the cost on
// the instantiation path is one call plus the adapter closures the fold needs
// to carry `instantiate` and `id` inward — and nothing at all while no
// callback is installed.
const composeInstantiationCallbacks = callbacks => {
  if (callbacks.length === 0) {
    return undefined;
  }

  if (callbacks.length === 1) {
    return callbacks[0];
  }

  return callbacks.reduceRight(
    (inner, callback) => (di, id, instantiate, params) =>
      callback(
        di,
        id,
        (innerDi, ...innerParams) =>
          inner(innerDi, id, instantiate, innerParams),
        params,
      ),
  );
};

export default containerId => {
  const injectableSet = new Set();

  const decoratorCache = {
    injection: null,
    injectionByAlias: new Map(),
    preInject: null,
    preInjectByAlias: new Map(),
  };
  const overridingInjectables = new Map();
  let sideEffectsArePrevented = true;
  const alreadyInjected = new Set();
  const injectablesWithPermittedSideEffects = new Set();
  const injectableIdSet = new Set();

  const injectableAndRegistrationContext = new Map();
  const instancesByInjectableMap = new Map();
  const injectablesByInjectionToken = new Map();
  const namespacedIdByInjectableMap = new Map();
  const childrenByParentMap = new Map();

  // Global instantiation callbacks, outermost first, and the single composed
  // function they fold into. `undefined` when none are installed, which is
  // what lets the instantiation path skip this machinery entirely.
  let globalInstantiationCallbacks = [];
  let composedGlobalInstantiationCallback = undefined;

  const getNamespacedId = getNamespacedIdFor(injectableAndRegistrationContext);
  const getScopedId = getScopedIdFor(injectableAndRegistrationContext);

  const {
    resolveInjectionTokenOf,
    getInjectionTokenOf,
    forgetInjectionTokenOf,
  } = injectionTokenResolutionFor({ injectableAndRegistrationContext });

  const getRelatedInjectables = getRelatedInjectablesFor({
    injectablesByInjectionToken,
    injectableSet,
  });

  const scopeBinding = scopeBindingFor({
    injectableAndRegistrationContext,
    injectablesByInjectionToken,
    getInjectionTokenOf,
  });

  const { getVisibleInjectables } = scopeBinding;

  const getInjectablesToInject = getInjectablesToInjectFor({
    injectablesByInjectionToken,
    injectableSet,
    getVisibleInjectables,
  });

  // The party that asked for the elements of a token bound to scope, while
  // they are injected: see privateInjectManyFor.
  const injectingPartyOfElements = { current: undefined };

  const containerRootContextItem = {
    injectable: { id: containerId, aliasType: 'container' },
  };

  const rootInjectable = containerRootContextItem.injectable;

  const checkForAbstractToken = checkForAbstractTokenFor({ getNamespacedId });

  const nonDecoratedPrivateInjectManyForUnknownMeta =
    nonDecoratedPrivateInjectManyFor({
      getInjectablesToInject,
      injectingPartyOfElements,
      // Elements go through the element slot, not `privateDi.inject`: entry
      // wrappers (once-per-operation hooks) must not re-fire per element,
      // while injection decorators still apply per element.
      getInject: () => elementInject,
      namespacedIdByInjectableMap,
    });

  const nonDecoratedPrivateInjectMany =
    nonDecoratedPrivateInjectManyForUnknownMeta({
      withMeta: false,
    });

  const nonDecoratedPrivateInjectManyWithMeta =
    nonDecoratedPrivateInjectManyForUnknownMeta({
      withMeta: true,
    });

  const getApplicableDecorators = getApplicableDecoratorsFor({
    injectMany: nonDecoratedPrivateInjectMany,
    getInject: () => nonDecoratedPrivateInject,
    injectablesByInjectionToken,
    getInjectionTokenOf,
    scopeBinding,
  });

  // The callbacks of registration or deregistration that the injectable is
  // within the scope of: for a contribution to a token bound to scope, which
  // is told of to no other.
  const getCallbacksThereFor = (callbackToken, injectable) => {
    const registered = injectablesByInjectionToken.get(callbackToken);
    const callbacks = [];

    if (!registered) {
      return callbacks;
    }

    for (const callback of registered) {
      if (scopeBinding.isThereFor(injectable, callback)) {
        callbacks.push(
          nonDecoratedPrivateInject({
            alias: callback,
            instantiationParameters: [],
            injectingInjectable: callbackToken,
          }),
        );
      }
    }

    return callbacks;
  };

  const getGlobalInstantiationCallback = () =>
    composedGlobalInstantiationCallback;

  const addGlobalInstantiationCallback = callback => {
    globalInstantiationCallbacks = [...globalInstantiationCallbacks, callback];

    composedGlobalInstantiationCallback = composeInstantiationCallbacks(
      globalInstantiationCallbacks,
    );

    let disposed = false;

    return () => {
      if (disposed) {
        return;
      }

      disposed = true;

      // Remove one occurrence by index: the same function may legitimately be
      // added twice, and each add owns exactly one disposal.
      const index = globalInstantiationCallbacks.indexOf(callback);

      if (index === -1) {
        return;
      }

      globalInstantiationCallbacks = globalInstantiationCallbacks.filter(
        (_, i) => i !== index,
      );

      composedGlobalInstantiationCallback = composeInstantiationCallbacks(
        globalInstantiationCallbacks,
      );
    };
  };

  const getSideEffectsArePrevented = injectable =>
    sideEffectsArePrevented &&
    injectable.causesSideEffects &&
    !injectablesWithPermittedSideEffects.has(injectable);

  const checkForSideEffects = checkForSideEffectsFor({
    getSideEffectsArePrevented,
    getNamespacedId,
  });

  const checkForNoMatches = checkForNoMatchesFor({
    getNamespacedId,
  });

  const checkForTooManyMatches = checkForTooManyMatchesFor({
    getNamespacedId,
  });

  const checkForNonMaybeCardinality = checkForNonMaybeCardinalityFor({
    getNamespacedId,
  });

  const checkForUndeclaredConsumption = checkForUndeclaredConsumptionFor({
    getNamespacedId,
  });

  // Enforcement wraps the slots rather than living inside the operation
  // functions, so that the machinery — decorator and callback dispatch, purge
  // callbacks — stays exempt: it holds the raw operations captured at
  // construction and never reads these slots.
  const withConsumptionEnforcement = toBeCalled => args => {
    checkForUndeclaredConsumption(args);

    return toBeCalled(args);
  };

  // What every `di` of an injectable2 of this container is given to keep,
  // for the getters it shares with the `di`s of every container: the scope
  // walk, and the members of the mixins this container has registered, by
  // name. Registering a mixin adds to the latter, which gives its members to
  // each such `di`, those already made included, and making a `di` costs the
  // same however many there are.
  const membersOfMixins = new Map();
  const idOfMixinByNameOfMember = new Map();
  const registeredMixins = new Set();
  const ofContainer = {
    getScopedId,
    membersOfMixins,
    // The `di` given to a lifecycle for telling the key of an instance, kept
    // for each injectable and each party injecting it.
    disForKeysByInjectable: new WeakMap(),
  };

  const nonDecoratedPrivateInjectUnknownMeta = privateInjectFor({
    getInjectablesToInject,
    injectableSet,
    alreadyInjected,
    overridingInjectables,
    instancesByInjectableMap,
    getDi: () => privateDi,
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
    getGlobalInstantiationCallback,
  });

  const nonDecoratedPrivateInject = nonDecoratedPrivateInjectUnknownMeta({
    withMeta: false,
  });

  const nonDecoratedPrivateInjectWithMeta =
    nonDecoratedPrivateInjectUnknownMeta({
      withMeta: true,
    });

  const withInjectionDecorators = withInjectionDecoratorsFor({
    decoratorCache,
    getApplicableDecorators,
    targetIsBoundToScope: scopeBinding.targetIsBoundToScope,
    injectingPartyOfElements,
  });

  // Injection decorators apply only on the per-injectable inject path.
  // injectMany resolves related injectables and calls the (decorated) inject
  // on each, so decorators still fire per element — but the token-level
  // injectMany is never wrapped.
  const decoratedPrivateInject = withInjectionDecorators(
    nonDecoratedPrivateInject,
  );

  const decoratedPrivateInjectWithMeta = withInjectionDecorators(
    nonDecoratedPrivateInjectWithMeta,
  );

  const withPreInjectCallbacks = withPreInjectCallbacksFor({
    decoratorCache,
    getApplicableDecorators,
    targetIsBoundToScope: scopeBinding.targetIsBoundToScope,
  });

  const withPreInjectCallbacksForInject = withPreInjectCallbacks('inject');

  const withPreInjectCallbacksForInjectMany =
    withPreInjectCallbacks('injectMany');

  const preInjectNonDecoratedInject = withPreInjectCallbacksForInject(
    nonDecoratedPrivateInject,
  );

  const preInjectDecoratedInject = withPreInjectCallbacksForInject(
    decoratedPrivateInject,
  );

  const preInjectNonDecoratedInjectWithMeta = withPreInjectCallbacksForInject(
    nonDecoratedPrivateInjectWithMeta,
  );

  const preInjectDecoratedInjectWithMeta = withPreInjectCallbacksForInject(
    decoratedPrivateInjectWithMeta,
  );

  const preInjectInjectMany = withPreInjectCallbacksForInjectMany(
    nonDecoratedPrivateInjectMany,
  );

  const preInjectInjectManyWithMeta = withPreInjectCallbacksForInjectMany(
    nonDecoratedPrivateInjectManyWithMeta,
  );

  // The inject used for injectMany elements: decorated per element when
  // injection decorators exist, but never wrapped by entry-level hooks
  // (pre-inject callbacks fire once per operation, not per element).
  let elementInject = nonDecoratedPrivateInject;

  // Wires the decorated and pre-inject-hooked variants in only while at
  // least one matching contributor is registered, so the common bare case
  // pays no wrapper frame at all. Every reader of the privateDi slots (and
  // `elementInject`, via the getInject thunk) reads them at call time.
  const syncInjectWiring = () => {
    const registeredDecorators = injectablesByInjectionToken.get(
      injectionDecoratorToken,
    );

    const decoratorsActive =
      registeredDecorators !== undefined && registeredDecorators.size > 0;

    const registeredPreInjectCallbacks = injectablesByInjectionToken.get(
      preInjectCallbackToken,
    );

    const preInjectActive =
      registeredPreInjectCallbacks !== undefined &&
      registeredPreInjectCallbacks.size > 0;

    elementInject = decoratorsActive
      ? decoratedPrivateInject
      : nonDecoratedPrivateInject;

    privateDi.inject = preInjectActive
      ? decoratorsActive
        ? preInjectDecoratedInject
        : preInjectNonDecoratedInject
      : elementInject;

    privateDi.injectWithMeta = preInjectActive
      ? decoratorsActive
        ? preInjectDecoratedInjectWithMeta
        : preInjectNonDecoratedInjectWithMeta
      : decoratorsActive
      ? decoratedPrivateInjectWithMeta
      : nonDecoratedPrivateInjectWithMeta;

    privateDi.injectMany = preInjectActive
      ? preInjectInjectMany
      : nonDecoratedPrivateInjectMany;

    privateDi.injectManyWithMeta = preInjectActive
      ? preInjectInjectManyWithMeta
      : nonDecoratedPrivateInjectManyWithMeta;

    // `elementInject` is deliberately left unwrapped: enforcement is per
    // inject operation, and an injectMany's elements were already covered by
    // the check on the operation itself.
    privateDi.inject = withConsumptionEnforcement(privateDi.inject);
    privateDi.injectWithMeta = withConsumptionEnforcement(
      privateDi.injectWithMeta,
    );
    privateDi.injectMany = withConsumptionEnforcement(privateDi.injectMany);
    privateDi.injectManyWithMeta = withConsumptionEnforcement(
      privateDi.injectManyWithMeta,
    );
  };

  const firePurgeCallbacks = firePurgeCallbacksFor({
    getApplicableDecorators,
  });

  const rawRegisterSingle = registerSingleFor({
    canBeSeenTogether: scopeBinding.canBeSeenTogether,
    injectableSet,
    namespacedIdByInjectableMap,
    instancesByInjectableMap,
    injectablesByInjectionToken,
    injectableIdSet,
    injectableAndRegistrationContext,
    childrenByParentMap,
    firePurgeCallbacks,
    resolveInjectionTokenOf,
    getInjectionTokenOf,
  });

  const registerSingle = (injectable, context) => {
    rawRegisterSingle(injectable, context);

    const injectionToken = getInjectionTokenOf(injectable);

    let wiringChanged = false;

    if (isRelatedToToken(injectionToken, injectionDecoratorToken)) {
      decoratorCache.injection = null;
      wiringChanged = true;
    }

    if (isRelatedToToken(injectionToken, preInjectCallbackToken)) {
      decoratorCache.preInject = null;
      wiringChanged = true;
    }

    if (wiringChanged) {
      syncInjectWiring();
    }
  };

  // Callbacks registered against a specific target also land under the
  // abstract token, so an empty set here means no purge callback can apply.
  const anyPurgeCallbacksRegistered = () => {
    const registered = injectablesByInjectionToken.get(
      instancePurgeCallbackToken,
    );

    return registered !== undefined && registered.size > 0;
  };

  const purgeInstances = purgeInstancesFor({
    getRelatedInjectables,
    instancesByInjectableMap,
    firePurgeCallbacks,
    anyPurgeCallbacksRegistered,
  });

  const purgeStoredInstances = purgeStoredInstancesFor({
    instancesByInjectableMap,
    firePurgeCallbacks,
    anyPurgeCallbacksRegistered,
  });

  const deregister = deregisterFor({
    injectMany: nonDecoratedPrivateInjectMany,
    getApplicableDecorators,
    injectableSet,
    injectableAndRegistrationContext,
    injectablesByInjectionToken,
    overridingInjectables,
    purgeInstances,
    injectableIdSet,
    namespacedIdByInjectableMap,
    childrenByParentMap,
    // Todo: get rid of function usage.
    getDi: () => privateDi,
    decoratorCache,
    syncInjectWiring,
    getInjectionTokenOf,
    forgetInjectionTokenOf,
    getCallbacksThereFor,
  });

  const privateRegister = registerFor({
    registerSingle,
    injectMany: nonDecoratedPrivateInjectMany,
    getApplicableDecorators,
    resolveInjectionTokenOf,
    getInjectionTokenOf,
    getCallbacksThereFor,
  });

  const earlyOverride = earlyOverrideFor({
    getRelatedInjectables,
    alreadyInjected,
    overridingInjectables,
    getNamespacedId,
  });

  const earlyOverride2 = earlyOverride2For({
    getRelatedInjectables,
    alreadyInjected,
    overridingInjectables,
    getNamespacedId,
  });

  const override = overrideFor({
    getRelatedInjectables,
    earlyOverride,
  });

  const override2 = overrideFor({
    getRelatedInjectables,
    earlyOverride: earlyOverride2,
  });

  const unoverride = unoverrideFor({
    overridingInjectables,
    getRelatedInjectables,
    getNamespacedId,
  });

  const purgeAllButOverrides = () => {
    injectableSet.clear();
    alreadyInjected.clear();
    injectableIdSet.clear();
    injectableAndRegistrationContext.clear();
    instancesByInjectableMap.clear();
    injectablesByInjectionToken.clear();
    namespacedIdByInjectableMap.clear();
    childrenByParentMap.clear();
    ofContainer.disForKeysByInjectable = new WeakMap();
    decoratorCache.injection = null;
    decoratorCache.preInject = null;
    syncInjectWiring();
  };

  // The immediate parent is the last registration context item; a missing
  // entry or a container-level parent normalizes to rootInjectable so that
  // scope comparisons work uniformly for root and nested scopes.
  const getImmediateScopeOf = injectable => {
    const context = injectableAndRegistrationContext.get(injectable);
    const immediateParent = context?.[context.length - 1]?.injectable;

    return !immediateParent || immediateParent.aliasType === 'container'
      ? rootInjectable
      : immediateParent;
  };

  const privateDi = {
    // Swapped by syncInjectWiring: the decorated variants are wired
    // in only while at least one injection decorator is registered, so the
    // common no-decorator case pays no wrapper frame at all.
    inject: nonDecoratedPrivateInject,
    injectWithMeta: nonDecoratedPrivateInjectWithMeta,
    injectMany: nonDecoratedPrivateInjectMany,
    injectManyWithMeta: nonDecoratedPrivateInjectManyWithMeta,

    injectFactory:
      alias =>
      (...params) =>
        publicInject(alias, ...params),

    register: privateRegister,
    deregister,
    override,
    override2,
    earlyOverride,
    earlyOverride2,
    unoverride,

    reset: () => {
      overridingInjectables.clear();
    },

    permitSideEffects: alias => {
      if (alias === undefined) {
        sideEffectsArePrevented = false;
        return;
      }

      getRelatedInjectables(alias).forEach(injectable =>
        injectablesWithPermittedSideEffects.add(injectable),
      );
    },

    purge: purgeInstances,

    scopedPurge: (scopeInjectable, alias, ...keyParts) => {
      // Without an alias, the scope's own instances and those of whatever it
      // registered directly.
      if (alias === undefined) {
        const children = childrenByParentMap.get(scopeInjectable);

        purgeStoredInstances(
          children === undefined
            ? [scopeInjectable]
            : [scopeInjectable, ...children],
          keyParts,
        );

        return;
      }

      const injectables = getRelatedInjectables(alias);
      const allowedChildren = childrenByParentMap.get(scopeInjectable);

      for (let i = 0; i < injectables.length; i++) {
        const injectable = injectables[i];

        if (
          injectable !== scopeInjectable &&
          !allowedChildren?.has(injectable)
        ) {
          throw new Error(
            `Tried to purge "${namespacedIdByInjectableMap.get(
              injectable,
            )}" from "${namespacedIdByInjectableMap.get(
              scopeInjectable,
            )}", but it is not within its registration context tree.`,
          );
        }
      }

      purgeStoredInstances(injectables, keyParts);
    },

    purgeAllButOverrides,
    // For a token bound to scope, what is there for the container: these are
    // shared by everything injecting, and know no scope.
    hasRegistrations: alias =>
      alias.boundToScope === true
        ? getVisibleInjectables(alias, rootInjectable).length > 0
        : !!getRelatedInjectables(alias).length,

    getNumberOfRegistrations: alias =>
      alias.boundToScope === true
        ? getVisibleInjectables(alias, rootInjectable).length
        : getRelatedInjectables(alias).length,

    registeredInScopeOf: (scopeInjectable, alias) =>
      getRelatedInjectables(alias).some(
        injectable => getImmediateScopeOf(injectable) === scopeInjectable,
      ),

    registeredInSubtreeOf: (scopeInjectable, alias) =>
      getRelatedInjectables(alias).some(injectable => {
        let scope = getImmediateScopeOf(injectable);

        while (scope !== scopeInjectable && scope !== rootInjectable) {
          scope = getImmediateScopeOf(scope);
        }

        return scope === scopeInjectable;
      }),

    getNumberOfInstances: () => {
      const result = {};
      for (const [injectable, stored] of instancesByInjectableMap) {
        const namespacedId = namespacedIdByInjectableMap.get(injectable);
        if (!namespacedId) continue;

        let count = 0;
        if (isCompositeStorage(stored)) {
          for (const _ of stored.values()) count++;
        } else {
          count = 1;
        }
        if (count > 0) result[namespacedId] = count;
      }
      return result;
    },
  };

  // The slots start out holding the bare operations; wire them once up-front
  // so enforcement applies even in a container where nothing is registered.
  syncInjectWiring();

  const publicInject = (alias, ...args) =>
    privateDi.inject({
      alias,
      instantiationParameters: args,
      injectingInjectable: rootInjectable,
    });

  const publicInjectMany = (alias, ...args) =>
    privateDi.injectMany({
      alias,
      instantiationParameters: args,
      injectingInjectable: rootInjectable,
    });

  const publicInjectWithMeta = (alias, ...args) =>
    privateDi.injectWithMeta({
      alias,
      instantiationParameters: args,
      injectingInjectable: rootInjectable,
    });

  const publicInjectManyWithMeta = (alias, ...args) =>
    privateDi.injectManyWithMeta({
      alias,
      instantiationParameters: args,
      injectingInjectable: rootInjectable,
    });

  // What a member of a mixin is given when it is read from the container
  // itself: the container, spelled as the `di` of an injectable2 is, with
  // every way to inject returning a factory. Made when first needed.
  let rootDiForMixins;

  const getRootDiForMixins = () => {
    if (rootDiForMixins === undefined) {
      rootDiForMixins = {
        register: publicDi.register,
        deregister: publicDi.deregister,
        sourceNamespace: undefined,
        hasRegistrations: publicDi.hasRegistrations,
        getNumberOfRegistrations: publicDi.getNumberOfRegistrations,
        getNumberOfInstances: publicDi.getNumberOfInstances,
        purge: publicDi.purge,
        registeredInLocalScope: publicDi.registeredInLocalScope,
        registeredInLocalScopeSubtree: publicDi.registeredInLocalScopeSubtree,
        id: containerId,
        scopeIds: [],
        scopedId: [],
        inject: publicDi.inject2,
        injectMany: publicDi.injectMany2,
        injectMaybe: publicDi.injectMaybe2,
        injectWithMeta: publicDi.injectWithMeta2,
        injectManyWithMeta: publicDi.injectManyWithMeta2,
        injectMaybeWithMeta: publicDi.injectMaybeWithMeta2,
      };
    }

    return rootDiForMixins;
  };

  const registerMixin = mixin => {
    if (mixin?.aliasType !== diMixinSymbol) {
      throw new Error(
        `Tried to register a mixin in container "${containerId}", but what was given is not a mixin. Create one with "getDiMixin".`,
      );
    }

    // Registering the same mixin again does nothing: mixins outlast a purge of
    // the container, while whatever registers them with the rest of its setup,
    // as a test that starts its application again does, comes by again.
    if (registeredMixins.has(mixin)) {
      return;
    }

    const namesOfMembers = Object.keys(mixin.members);

    // Everything is checked before anything is added, so a mixin that is
    // refused leaves nothing of itself behind.
    for (const name of namesOfMembers) {
      const idOfOtherMixin = idOfMixinByNameOfMember.get(name);

      if (idOfOtherMixin === mixin.id) {
        throw new Error(
          `Tried to register mixin "${mixin.id}" in container "${containerId}", but another mixin of that ID is already registered.`,
        );
      }

      if (idOfOtherMixin !== undefined) {
        throw new Error(
          `Tried to register mixin "${mixin.id}" in container "${containerId}", but its member "${name}" is already a member of mixin "${idOfOtherMixin}".`,
        );
      }

      if (
        namesOfMinimalDi2.has(name) ||
        name in Object.prototype ||
        name in publicDi
      ) {
        throw new Error(
          `Tried to register mixin "${mixin.id}" in container "${containerId}", but its member "${name}" is already a member of the di.`,
        );
      }
    }

    registeredMixins.add(mixin);

    for (const name of namesOfMembers) {
      const member = mixin.members[name];

      idOfMixinByNameOfMember.set(name, mixin.id);

      membersOfMixins.set(name, member);

      makeNameAMemberOfMinimalDi2(name);

      Object.defineProperty(publicDi, name, {
        get: () => member(getRootDiForMixins()),
      });
    }
  };

  const publicDi = {
    ...privateDi,

    registerMixin,

    // Wraps every instantiation in this container, for cross-cutting concerns
    // that have no single target to hang off — adding context to a thrown
    // error, timing, tracing. Returns a disposer; callbacks compose, first
    // added outermost.
    //
    // Deliberately NOT an injection token, unlike every other extension point
    // in `tokens.js`. Firing a token-sourced callback means injecting it, and
    // that injection is itself an instantiation, so the hook re-enters itself
    // without bound. The targeted hooks escape this because they are
    // `.for(target)`-scoped — injecting the callback looks up
    // `someToken.for(thatCallback)`, which is empty — and a catch-all has no
    // such escape. Keeping the callbacks as plain functions, outside the
    // container, is what makes a catch-all tractable at all.
    addGlobalInstantiationCallback,

    inject: publicInject,
    injectWithMeta: publicInjectWithMeta,
    injectMany: publicInjectMany,
    injectManyWithMeta: publicInjectManyWithMeta,

    inject2:
      alias =>
      (...params) =>
        publicInject(alias, ...params),

    injectMany2:
      alias =>
      (...params) =>
        publicInjectMany(alias, ...params),

    // Resolves per call like injectMany, but unwraps to the single instance or
    // undefined — the 'zero-or-one' upper bound guarantees at most one.
    injectMaybe2: alias => {
      checkForNonMaybeCardinality(alias, rootInjectable);

      return (...params) => publicInjectMany(alias, ...params)[0];
    },

    injectWithMeta2:
      alias =>
      (...params) =>
        publicInjectWithMeta(alias, ...params),

    injectManyWithMeta2:
      alias =>
      (...params) =>
        publicInjectManyWithMeta(alias, ...params),

    // injectMaybe2 over the with-meta plane: unwraps to the single
    // meta-wrapped instance or undefined.
    injectMaybeWithMeta2: alias => {
      checkForNonMaybeCardinality(alias, rootInjectable);

      return (...params) => publicInjectManyWithMeta(alias, ...params)[0];
    },

    register: (...injectables) => {
      privateDi.register({
        injectables,
        context: [containerRootContextItem],
        source: rootInjectable,
      });
    },

    deregister: (...injectables) => {
      privateDi.deregister({
        injectables,
        context: [containerRootContextItem],
        source: rootInjectable,
      });
    },

    registeredInLocalScope: alias =>
      privateDi.registeredInScopeOf(rootInjectable, alias),

    validate: validateFor({
      containerId,
      injectableSet,
      injectablesByInjectionToken,
      namespacedIdByInjectableMap,
      overridingInjectables,
      getVisibleInjectables,
    }),

    registeredInLocalScopeSubtree: alias =>
      privateDi.registeredInSubtreeOf(rootInjectable, alias),
  };

  return publicDi;
};
