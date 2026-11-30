# Dependency injection for React in Ogre Tools

Makes React components part of [`@ogre-tools/injectable`](../core/README.md): a component is an injectable, declares what it injects, and can be overridden and contributed against a token like any other.

```
$ npm install @ogre-tools/injectable
$ npm install @ogre-tools/injectable-react
```

## The container in React

`DiContextProvider` hands a container to everything rendered within it. Its `value` is the container itself.

```tsx
import { createContainer } from "@ogre-tools/injectable";
import { DiContextProvider } from "@ogre-tools/injectable-react";

const di = createContainer("some-container");

root.render(
  <DiContextProvider value={di}>
    <App />
  </DiContextProvider>,
);
```

## An injectable component and its own `di`

`getInjectableComponent2` makes a component that is also an injectable: it is registered in the container, and rendered like any component. A component that declares `consumptions` is given its own `di` as the prop `di`, typed by them. This is the same `di` the `instantiate` of a `getInjectable2` is given, so a component injects the way every other injectable does.

```tsx
import type { ConsumptionDi } from "@ogre-tools/injectable";
import { getInjectableComponent2 } from "@ogre-tools/injectable-react";

export const Greeting = getInjectableComponent2({
  id: "greeting",
  consumptions: [greetingInjectionToken],

  Component: ({ di, name }: { name: string; di: ConsumptionDi<typeof greetingInjectionToken> }) => {
    const greet = di.inject(greetingInjectionToken);

    return <div>{greet(name)}</div>;
  },
});

di.register(Greeting);

<Greeting name="World" />;
```

- **Tokens are declared, injectables are not.** A token that is injected must be in `consumptions`: an undeclared one is refused, by type and at runtime. An injectable injected by reference needs no declaration. `consumptions: []` still gives the component its `di`.
- **It is not a hook.** `di.inject` can be called anywhere in the component, in a condition or a loop included. The `di` is the same object for every render.
- **It injects as the component.** The `di` belongs to the component where it is registered, wherever it is rendered. So a token bound to scope resolves to what is there for the component, which no hook can do.
- **The `di` is the component's own.** A `di` passed as a prop by whoever renders the component is ignored, and is not part of the component's props.
- **The members of mixins are there.** A container that registered a mixin, such as the reactive injects of `@ogre-tools/injectable-extension-for-mobx`, has its members in this `di` too: `di.computedInjectMany(someToken)`.
- **Without `consumptions`, there is no `di` prop.** The component is rendered with the props it was given, and nothing else.

### Promises

The `di` hands back what was injected as it is. When that is a promise, read it with React's `use`, as any promise in React:

```tsx
import { use } from "react";

export const UserName = getInjectableComponent2({
  id: "user-name",
  consumptions: [userInjectionToken],

  Component: ({ di, id }: { id: string; di: ConsumptionDi<typeof userInjectionToken> }) => {
    const user = use(di.inject(userInjectionToken)(id));

    return <div>{user.name}</div>;
  },

  PlaceholderComponent: () => <div>Loading...</div>,
});
```

`PlaceholderComponent` is shown while the component is suspended, and is given the component's props. Without one, the suspension is for a `Suspense` further up to catch.

### As an injectable

- **`injectionToken`** registers the component as an implementation of a token, so it can be injected, or rendered, through the token.
- **It can be overridden**, with `di.override` like any injectable. The override is rendered in its place.
- **`causesSideEffects`** and **`tags`** mean what they mean for any injectable.
- **The same component can be registered in several containers**, and renders from the one given by the `DiContextProvider` it is under.

## A token that is a component

`getInjectionTokenComponent2` makes an injection token that can be rendered: rendering it renders the component registered against it.

```tsx
import { getInjectableComponent2, getInjectionTokenComponent2 } from "@ogre-tools/injectable-react";

export const Avatar = getInjectionTokenComponent2<React.ComponentType<{ userId: string }>>({
  id: "avatar",
})();

export const InitialsAvatar = getInjectableComponent2({
  id: "initials-avatar",
  injectionToken: Avatar,
  Component: ({ userId }: { userId: string }) => <span>{userId.slice(0, 2)}</span>,
});

di.register(InitialsAvatar);

<Avatar userId="some-user" />;
```

- Its cardinality is `one`: rendering it with nothing registered against it throws.
- Called with a factory, `getInjectionTokenComponent2(options)(factory)`, it is abstract: only `SomeToken.for(specifier)` can be rendered, each with its own implementation.

## Hooks, for components that are not injectables

A plain component has no `di` of its own. It injects with a hook, from the container given by `DiContextProvider`.

| Hook | Gives |
| --- | --- |
| `useInject2(alias)` | A factory to call for the value: `useInject2(someToken)(...params)`. The factory is the same for every render. |
| `useInject(alias, ...params)` | The value itself, synchronously. A promise is awaited by suspending, so a `Suspense` has to be above. |
| `useInjectDeferred(alias, ...params)` | As `useInject`, but while a new value is pending it keeps giving the previous one, instead of suspending again. |
| `useDi()` | The container, for a hook of your own that injects what its caller chooses. |

The hooks refuse a token bound to scope: a hook injects from the container, which is in no scope. The error tells what to do instead, which is to declare the token in the `consumptions` of an injectable component, and inject it through the `di` the component is given.

`useInject` and `useInjectDeferred` also refuse a transient that gives a promise: suspending would instantiate it again on every attempt.

## Components handed to a factory

A factory that takes a component from its caller, and registers it, can take it together with its consumptions, written as an object of its own:

```tsx
someFactory({
  Component: {
    consumptions: [someToken],
    Component: ({ di }) => <div>{di.inject(someToken)()}</div>,
  },
});
```

For the factory's side there are three helpers:

- **`isInstantiableComponent(value)`** tells such an object from a plain component.
- **`getComponentAndConsumptions(given)`** gives `{ Component, consumptions }` to hand to `getInjectableComponent2`, with `consumptions` as `undefined` for a plain component.
- **`getComponentForRegistration(id, given)`** is for a factory that hands the component on as a value inside an injectable of its own. It gives `{ injectables, componentFor(di) }`: what to register beside that injectable, and how the injectable comes by the component.

The types are `InstantiableComponent<Props, Cons>` and `MaybeInstantiableComponent<Props, Cons>`.

## Older API

`getInjectableComponent` and `getInjectionTokenComponent` are the same for injectables and tokens of the older kind, without consumptions and cardinality.

`withInjectables` is deprecated. Use `getInjectableComponent2` with `consumptions`, or the hooks.

## Documentation

The unit tests beside the sources document every behaviour above.
