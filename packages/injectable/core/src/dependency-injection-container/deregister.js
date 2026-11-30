import {
  deregistrationCallbackToken,
  deregistrationDecoratorToken,
  injectionDecoratorToken,
  preInjectCallbackToken,
} from './tokens';
import toFlatInjectables from './toFlatInjectables';
import isInjectionToken from '../getInjectionToken/isInjectionToken';
import { getRelatedTokens, isRelatedToToken } from './getRelatedTokens';
import { invalidateRelatedInjectablesCache } from './getRelatedInjectablesFor';
import { forgetScopesOfContributions } from './scopeBinding';
import flow from './fastFlow';

export const deregisterFor =
  ({
    injectMany,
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
    getDi,
    decoratorCache,
    syncInjectWiring,
    getInjectionTokenOf,
    forgetInjectionTokenOf,
    getCallbacksThereFor,
  }) =>
  ({ injectables, context, source }) => {
    // Collect callbacks first (while all injectables are still registered)
    const callbacks = injectMany({
      alias: deregistrationCallbackToken,
      instantiationParameters: [],
      injectingInjectable: source,
    });

    const flatInjectables = toFlatInjectables(injectables);

    // Fire callbacks for all injectables being deregistered (original batch semantics),
    // each with the token it was registered under, and its namespaced id: what
    // an injectable injecting from within it knows as its `sourceNamespace`,
    // when it is a scope.
    flatInjectables.forEach(injectable => {
      const injectionToken = getInjectionTokenOf(injectable);
      const namespacedId = namespacedIdByInjectableMap.get(injectable);

      // A contribution to a token bound to scope is told of only to the
      // callbacks it is within the scope of.
      const applicable =
        injectionToken?.boundToScope === true
          ? getCallbacksThereFor(deregistrationCallbackToken, injectable)
          : callbacks;

      applicable.forEach(callback => {
        callback(injectable, injectionToken, namespacedId);
      });
    });

    const di = getDi();

    const deregisterSingle = deregisterSingleFor({
      injectableSet,
      injectableAndRegistrationContext,
      injectablesByInjectionToken,
      overridingInjectables,
      purgeInstances,
      injectableIdSet,
      namespacedIdByInjectableMap,
      childrenByParentMap,
      di,
      getInjectionTokenOf,
      forgetInjectionTokenOf,
    });

    let injectWiringChanged = false;

    flatInjectables.forEach(injectable => {
      const injectionToken = getInjectionTokenOf(injectable);

      if (isRelatedToToken(injectionToken, injectionDecoratorToken)) {
        decoratorCache.injection = null;
        injectWiringChanged = true;
      }

      if (isRelatedToToken(injectionToken, preInjectCallbackToken)) {
        decoratorCache.preInject = null;
        injectWiringChanged = true;
      }

      const decorators = getApplicableDecorators({
        decoratorToken: deregistrationDecoratorToken,
        target: injectable,
        injectingInjectable: source,
      });

      if (decorators.length === 0) {
        deregisterSingle(injectable);
        return;
      }

      const decoratedDeregister = flow(...decorators)(deregisterSingle);

      decoratedDeregister(injectable);
    });

    // Recomputed from the registration index after the removals, so a
    // deregistration decorator that prevented the removal is handled too.
    if (injectWiringChanged) {
      syncInjectWiring();
    }
  };

export const deregisterSingleFor =
  ({
    injectableSet,
    injectableAndRegistrationContext,
    injectablesByInjectionToken,
    overridingInjectables,
    purgeInstances,
    injectableIdSet,
    namespacedIdByInjectableMap,
    childrenByParentMap,
    di,
    getInjectionTokenOf,
    forgetInjectionTokenOf,
  }) =>
  injectable => {
    if (isInjectionToken(injectable)) {
      throw new Error(
        `Tried to deregister using injection token "${injectable.id}", but deregistration using token is illegal.`,
      );
    }

    if (!injectableSet.has(injectable)) {
      throw new Error(
        `Tried to deregister non-registered injectable "${injectable.id}".`,
      );
    }

    // Cascade deregister children using the reverse index (O(1) lookup).
    const children = childrenByParentMap.get(injectable);

    if (children) {
      children.forEach(child => {
        injectableAndRegistrationContext.delete(child);

        if (injectableSet.has(child)) {
          di.deregister({
            injectables: [child],
          });
        }
      });

      childrenByParentMap.delete(injectable);
    }

    purgeInstances(injectable);
    injectableAndRegistrationContext.delete(injectable);
    const namespacedId = namespacedIdByInjectableMap.get(injectable);
    injectableIdSet.delete(namespacedId);
    injectableSet.delete(injectable);
    namespacedIdByInjectableMap.delete(injectable);

    const tokens = getRelatedTokens(getInjectionTokenOf(injectable));

    tokens.forEach(token => {
      const tokenSet = injectablesByInjectionToken.get(token);
      tokenSet.delete(injectable);
      invalidateRelatedInjectablesCache(tokenSet);

      if (token.boundToScope === true) {
        forgetScopesOfContributions(tokenSet);
      }
    });

    // Resolved per registration, so a later registration, in another scope,
    // resolves afresh.
    forgetInjectionTokenOf(injectable);

    overridingInjectables.delete(injectable);
  };
