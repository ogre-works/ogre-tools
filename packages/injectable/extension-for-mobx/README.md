# MobX support for Injectable in Ogre Tools

Reactive ways to inject for [`@ogre-tools/injectable`](../core/README.md): what they give follows what is registered. Something registered later starts being given, and something deregistered stops, and whatever observes through MobX is told.

```
$ npm install @ogre-tools/injectable
$ npm install @ogre-tools/injectable-extension-for-mobx
```

## Setting a container up

```ts
import { createContainer } from "@ogre-tools/injectable";
import { registerMobX } from "@ogre-tools/injectable-extension-for-mobx";

const di = createContainer("some-container");

registerMobX(di);
```

`registerMobX` is needed once for each container, before any reactive inject. Calling it again does nothing. Each container keeps its own reactivity.

## Reactive injects as members of the `di`

`registerMobX` registers a [mixin](../core/README.md#mixins-of-the-di) that gives every `di` of the container these members:

| Member | For a token of | Gives, when called |
| --- | --- | --- |
| `di.computedInjectMany(token)` | `zero-or-many`, `one-or-many` | every instance |
| `di.computedInjectMaybe(token)` | `zero-or-one` | the instance, or `undefined` |
| `di.computedInjectManySettled(token)` | `zero-or-many`, `one-or-many` | every instance, with a promise left out until it settles, and what it resolved with in its place from then on |
| `di.computedInjectManyWithMeta(token)`, `di.computedInjectMaybeWithMeta(token)`, `di.computedInjectManySettledWithMeta(token)` | as above | the same, each as `{ instance, meta: { id } }` |

Each returns what the `di` itself would for the token: a function to call for the value, with the token's parameters. Called in a reactive context (a `computed`, an `autorun`, an `observer` component), it observes registrations and deregistrations.

```ts
import { getInjectable2, getInjectionToken2 } from "@ogre-tools/injectable";
import { computed } from "mobx";

const pluginInjectionToken = getInjectionToken2<{ singleFactory: () => Plugin }>({
  id: "plugin",
  cardinality: "zero-or-many",
})();

const pluginNamesInjectable = getInjectable2({
  id: "plugin-names",
  consumptions: [pluginInjectionToken],

  instantiate: (di) => {
    const getPlugins = di.computedInjectMany(pluginInjectionToken);

    return () => computed(() => getPlugins().map((plugin) => plugin.name));
  },
});
```

Key properties:

- **They inject as the party whose `di` they are read from.** A token that party did not declare in its `consumptions` is refused, by type and at runtime, as for any inject of its own. A token bound to scope resolves to what is there for that party.
- **They are in every `di` of the container:** the one an injectable2 is instantiated with, the one an injectable component of `@ogre-tools/injectable-react` is given as a prop, and the container's own, where `di.computedInjectMany(token)` injects anything.
- **Asking again gives the same function.** For the same `di` and token, the function is the same, and for the same parameters it reads the same computed.
- **One computed for each set of parameters,** each reacting to registrations.
- **Parameters are told apart as a `Map` tells its keys:** a primitive by its value, and an object or a function by its reference. Two objects that are alike are two sets of parameters, each with a computed of its own, so a parameter that is an object should be the same object from one read to the next: one made anew for each read, as `getValues({ id })` in a render is, never reads a computed that was there before.
- **A computed is let go of with its parameters.** A parameter that is an object or a function is held weakly, so a computed for one goes when the object does. Computeds for primitives stay for as long as the `di` does.
- **Several registrations in one MobX action are one change** to whatever observes.
- **A specific token is observed on its own.** Observing `someToken.for(x)` reacts to that specific token alone. Observing the general token reacts to every specific one too.
- **The settled kind throws what a promise rejected with,** to whoever reads.
- **Footgun: the types are wider than the registration.** The members are typed wherever this package is part of the program. In a container where `registerMobX` was not called they are `undefined`, and calling one fails with `di.computedInjectMany is not a function`. Call `registerMobX(di)` for that container.

## Reactive injects that are injected

The older way: helpers that are themselves injected, and called with the token.

| Token to inject | Called as | Gives |
| --- | --- | --- |
| `computedInjectMany2InjectionToken` | `computedInjectMany(token)(...params)` | every instance |
| `computedInjectManyWithMeta2InjectionToken` | the same | every instance with its meta |
| `computedInjectMaybe2InjectionToken` | `computedInjectMaybe(token)(...params)` | the instance, or `undefined` |
| `computedInjectMaybeWithMeta2InjectionToken` | the same | the instance with its meta, or `undefined` |
| `computedInjectManyInjectionToken`, `computedInjectManyWithMetaInjectionToken`, `computedInjectMaybeInjectionToken`, `computedInjectMaybeWithMetaInjectionToken` | `helper(token, ...params)` | a MobX `IComputedValue` of the same, to `.get()` |

These inject from an injectable of the container, for whoever calls them. So they do not check the caller's consumptions, and they refuse a token bound to scope, telling to use the members of the `di` instead. Prefer the members of the `di` in new code.

## With registration decorators

A registration that a registration decorator dropped is not given. One it kept for later is given from when it is let through. That makes a feature flag: hold the registrations of a feature back until the flag is on, and everything observing reactively follows.

## Documentation

The unit tests in `src` document every behaviour above.
