import { getInjectableComponent2 } from '../getInjectableComponent/getInjectableComponent2';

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

// For a factory that hands the component on as a value, inside an injectable
// of its own, instead of making an injectable component of it: what to
// register beside that injectable, and how the injectable comes by the
// component. A plain component is handed on as it is. One given with its
// consumptions is made an injectable component, so that it is given its own
// `di` and injects as itself, from where the bunch is registered; the
// factory's injectable takes the component from it, once, through its `di`.
export const getComponentForRegistration = (id, given) => {
  const { Component, consumptions } = getComponentAndConsumptions(given);

  if (consumptions === undefined) {
    return { injectables: [], componentFor: () => Component };
  }

  const injectableComponent = getInjectableComponent2({
    id,
    consumptions,
    Component,
  });

  return {
    injectables: [injectableComponent],
    componentFor: di => di.inject(injectableComponent)(),
  };
};
