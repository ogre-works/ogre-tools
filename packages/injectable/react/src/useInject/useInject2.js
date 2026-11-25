import { useContext, useMemo } from 'react';
import { diContext } from '../withInjectables/withInjectables';
import { diOfInjectableComponentContext } from '../getInjectableComponent/diOfInjectableComponentContext';

export const useInject2 = alias => {
  // A token bound to scope is resolved by where the injecting party is
  // registered, and the container given to the React context is in no scope.
  // So such a token is injected as the nearest injectable component that
  // declares one as a consumption, through what that component provides.
  const di = useContext(
    alias?.boundToScope === true ? diOfInjectableComponentContext : diContext,
  );

  // `injectFactory`, not `inject2`: the context is given a container for
  // injection, which spells v2 injection that way and has no `inject2` at all.
  // The full container has both, which is why passing one in a test hides this.
  return useMemo(() => di.injectFactory(alias), [di, alias]);
};
