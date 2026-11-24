// A token bound to scope is resolved by where the injecting party is
// registered, and a hook injects from the container given to the React
// context, which is in no scope: it would get what is there for the container,
// whichever scope's component is rendering.
export const checkForTokenBoundToScope = alias => {
  if (alias?.boundToScope === true) {
    throw new Error(
      `Tried to inject "${alias.id}" with a hook, but it is bound to scope, and a hook is in no scope. Inject it in an injectable registered in the scope, and inject that injectable with the hook.`,
    );
  }
};
