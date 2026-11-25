// A token bound to scope is resolved by where the injecting party is
// registered, and a hook injects from the container given to the React
// context, which is in no scope: it would get what is there for the container,
// whichever scope's component is rendering. An injectable component that
// declares the token is given its own `di`, which injects as the component.
export const checkForTokenBoundToScope = alias => {
  if (alias?.boundToScope === true) {
    throw new Error(
      `Tried to inject "${alias.id}" with a hook, but it is bound to scope, and a hook is in no scope. Declare "${alias.id}" in the "consumptions" of an injectable component, and inject it through the "di" the component is given as a prop.`,
    );
  }
};
