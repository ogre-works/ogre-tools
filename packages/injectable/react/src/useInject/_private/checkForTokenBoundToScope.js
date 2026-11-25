// A token bound to scope is resolved by where the injecting party is
// registered, and the container given to the React context is in no scope.
// `useInject2` finds the party, the nearest injectable component declaring
// such a token; the hooks that inject an instance do not.
export const checkForTokenBoundToScope = alias => {
  if (alias?.boundToScope === true) {
    throw new Error(
      `Tried to inject "${alias.id}" with a hook, but it is bound to scope, and this hook is in no scope. Use useInject2 in an injectable component that declares "${alias.id}" in its "consumptions".`,
    );
  }
};
