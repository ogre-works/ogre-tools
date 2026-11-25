import React from 'react';

// What `useInject2` injects a token bound to scope through: the `di` of the
// nearest injectable component that declares such a token among its
// consumptions, so that the inject is that component's, from where it is
// registered. It is given in the shape of the container of the other context,
// `injectFactory`, so that the hook does the same for both.
//
// With no such component around the hook there is nothing to inject as, which
// is what the default tells.
export const diOfInjectableComponentContext = React.createContext({
  injectFactory: alias => {
    throw new Error(
      `Tried to inject "${alias.id}" with a hook, but it is bound to scope, and the hook is not under an injectable component that declares a token bound to scope as a consumption. Declare "${alias.id}" in the "consumptions" of the injectable component the hook is used in.`,
    );
  },
});
