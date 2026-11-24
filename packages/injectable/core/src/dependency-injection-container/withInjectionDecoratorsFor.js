import flow from './fastFlow';
import isInjectionToken from '../getInjectionToken/isInjectionToken';
import { injectionDecoratorToken } from './tokens';

export const withInjectionDecoratorsFor =
  ({
    decoratorCache,
    getApplicableDecorators,
    targetIsBoundToScope,
    injectingPartyOfElements,
  }) =>
  toBeDecorated =>
  ({ alias, instantiationParameters, injectingInjectable }) => {
    // When decoratorCache.injection is null, a decorator was registered or
    // deregistered — invalidate all per-alias cached compositions.
    if (decoratorCache.injection === null) {
      decoratorCache.injection = true;
      decoratorCache.injectionByAlias = new Map();
    }

    let decorated = decoratorCache.injectionByAlias.get(alias);

    if (decorated === undefined) {
      // What is bound to scope is decorated by who injects it, so nothing is
      // remembered for the alias: every inject of it comes here. An element
      // of an injectMany is injected with its token standing in, and the
      // party that asked for the many is the one that is held.
      if (targetIsBoundToScope(alias)) {
        const decorators = getApplicableDecorators(
          {
            decoratorToken: injectionDecoratorToken,
            target: alias,
            injectingInjectable,
          },
          isInjectionToken(injectingInjectable)
            ? injectingPartyOfElements.current
            : injectingInjectable,
        );

        if (decorators.length === 0) {
          return toBeDecorated({
            alias,
            instantiationParameters,
            injectingInjectable,
          });
        }

        return flow(...decorators)((...params) =>
          toBeDecorated({
            alias,
            instantiationParameters: params,
            injectingInjectable,
          }),
        )(...instantiationParameters);
      }

      const decorators = getApplicableDecorators({
        decoratorToken: injectionDecoratorToken,
        target: alias,
        injectingInjectable,
      });

      if (decorators.length > 0) {
        const boundInject = (...params) =>
          toBeDecorated({
            alias,
            instantiationParameters: params,
            injectingInjectable,
          });

        decorated = flow(...decorators)(boundInject);
      } else {
        decorated = null;
      }

      decoratorCache.injectionByAlias.set(alias, decorated);
    }

    if (decorated === null) {
      return toBeDecorated({
        alias,
        instantiationParameters,
        injectingInjectable,
      });
    }

    return decorated(...instantiationParameters);
  };
