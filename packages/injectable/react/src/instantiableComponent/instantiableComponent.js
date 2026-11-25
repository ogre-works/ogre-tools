// A component given the way an injectable component is written, as an object
// of its own: the `consumptions` it injects, and the `Component`, which is
// given its `di` as a prop. A bunch factory takes its component either so or
// plain, and makes the injectable component for it.
//
// Told from a plain component by being an object with a `Component` that is
// not an element type of React: what `memo`, `forwardRef` and `observer` give
// are objects too, marked with `$$typeof`.
export const isInstantiableComponent = value =>
  typeof value === 'object' &&
  value !== null &&
  !('$$typeof' in value) &&
  'Component' in value;

// What to give `getInjectableComponent2` for a component that is either:
// the component itself, and its consumptions, which are there, if only as
// none, exactly when the component is to be given its `di`.
export const getComponentAndConsumptions = component =>
  isInstantiableComponent(component)
    ? {
        Component: component.Component,
        consumptions: component.consumptions ?? [],
      }
    : { Component: component, consumptions: undefined };
