# Injectable - A Dependency Injection Library

## What is it?
- A lightweight and performant dependency injection library for TypeScript and JavaScript.
- Basically it's this: 
  1. Create a `di-container`
  2. Register an `injectable` to the `di-container`
  3. Inject an `instance` of the `injectable` from the `di-container`.

```ts
it("given di-container, and injectable, and the injectable is registered in the di-container, when the injectable is injected from the di-container, the resulting instance is ok", () => {
    const di = createContainer("some-di-container");
    
    const someInjectable = getInjectable({
      id: "some-injectable",
      instantiate: (di) => "some-instance",
    });
    
    di.register(someInjectable);
    
    const actualInstance = di.inject(someInjectable);
    
    expect(actualInstance).toBe("some-instance");
});
```

Notable: the unit-tests of this library are a designed as comprehensive documentation for **every** functionality `injectable` has. Look into `./scenarios` for this documentation.

## Why?
- Dependency Inversion Principle (DIP) of SOLID principles. DIP enables:
  - Decoupling
  - Composability
  - Unit-testability
  - Incremental refactoring
  - More compliance to Open/Closed Principle (OCP) -> Add more functionality without modifying existing code.
  - More flexible and clean architecture
- Plugin-architecture (enables 3rd party extensions/plugins, and Hot Feature Replacement during development)

## How is it different?
- Special features:
  - Injection Token -> a representation of an "interface" or a "contract".
  - An injected instance can be anything, even a primitives or a promise.
  - No requirement of classes or experimental TS-/JS-decorators to make injection work.
  - Lifecycle of **Keyed Singleton** -> an instance is made unique by a custom key as **Instantiation Parameter** (eg. id of customer).
  - React-compatibility and strong **Separation of Concerns** (UI-layer vs. Business-logic-layer).
  - MobX-compatibility and support for reactive extendability -> `computedInjectMany` observes new registrations during runtime.
  - Unit-testability with overriding, global overrides, and enforced no-side-effects.
  - `di.injectMany()` -> ability to inject all contributions to an injection Token.
  - Composability by using `injectableBunch` (ie. a group of `injectables` registered together to orchestrate more complex new behaviour).
  - Type-safe contracts with `.for()` and untyped/typed-specifiers.
  - (Auto-)registration enables Hollywood Principle -> "Don't call us, we'll call you".

## Key concepts
### Common
#### DI-container
- Contains **registrations** for all the `injectables` of an application so that they can be `injected` (see "To Inject").
- Short for **Dependency Injection Container**.

#### Injectable
- An instruction for what to **instantiate** when a `registered` `injectable` is `injected` from a `di-container`.
- Guarantees unique and namespaced id within `Feature` (or more technically `scope` — see [Scopes](#scopes)). The id is mostly used for error messages and debugging, but production code can access it too using `di.injectManyWithMeta`, which provides the id as meta-data, along with the usual instance.
- Has `lifecycle` of `singleton` as default.
- Can have an `instantiationParameter` to permit other `lifecycles`:
  - `singleton`: repeated injections of same `injectable` result in same instance. No `instantiationParameter` is permitted.
  - `keyedSingleton`: repeated injections of same `injectable` and same `instantiationParameter` result in same `instance`.
  - `transient`: repeated injections of same `injectable` result in different instance every time, regardless of `instantiationParameter`.
- Has access to `di` for recursively injecting other `injectables` as part of its instantiation.
- Can implement an `injectionToken`, which guarantees the `injectable` to comply to a "contract", and make it injectable indirectly as such. This enables decoupling and DIP, eg. injectables depend on `injectionTokens` instead of concrete implementations.
- Can also be injected directly using reference to the `injectable`, when creating a new `injectionToken` would be overkill.
- Can be injected indirectly as the single implementation of a certain `injectionToken`.
- Can be injected indirectly as one of many implementations of a certain `injectionToken`.
- Can be injected indirectly and reactively as one of many implementations of a certain `injectionToken` using `di.computedInjectMany` of the MobX extension. What it gives follows registrations and deregistrations, through MobX.
- The instance can be of **any type**, even primitive, or a `Promise`. A falsy instance (`false`, `0`, `""`, `null`) is remembered like any other. The one exception is `undefined`: an `instantiate` that returns nothing has made no instance to remember, so it is called again on each injection.

#### Instance
- Result of different ways "To Inject", such as `di.inject`. See "To Inject".
- Gets created by `instantiate()` of an `Ìnjectable`.

#### InstantiationParameter
- Parameter used with different ways "To Inject" distinguish instances of `keyedSingleton` `injectables`.

#### Lifecycles: `singleton`, `keyedSingleton`, `transient`
See Injectable.

#### `injectionToken`
- Contract (or interface, or abstraction) of an `Injectable`:
  - Type of **instance**
  - Type of `instantiationParameter` (when relevant) to permit instantiation of `keyedSingleton` injectables.
- Makes it possible for code to depend on decoupled abstractions instead of concrete implementations to satisfy DIP (Dependency Inversion Principle).
- Has **non-unique** id, relevant **only** for debugging and error-messages.
- Can be **general**, or more **specific** by using a **specifier**.
  - The **specifier** can even be **typed** to create generically typed specific tokens (see Specificity of `injectionTokens`).

`InjectionTokens` can have different names depending on perspective:
##### Contributable (injectionTokens)
- `injectionTokens` that one can implement as new `injectable` to extend the abilities of a system, eg. create new `injectable` that implements `paymentMethodInjectionToken` to teach a shop a new way to pay.

##### Consumable (injectionTokens)
- Also `injectionTokens`, but ones that can be injected as `di.inject()` to gain abilities such as `executeCliCommandInjectionToken`.

#### `instantiate()`
- Method of `injectable` which creates the instance when the `injectable` is injected. See "To Inject".

#### To Inject
- Different ways **To Inject**:
  1. Methods of `di` to inject one-off: `di.inject`, `di.injectMany`, `di.injectMaybe`, and the same with meta: `di.injectWithMeta`, `di.injectManyWithMeta`, `di.injectMaybeWithMeta`.
  2. Members that `@ogre-tools/injectable-extension-for-mobx` adds to the `di` to inject reactively: `di.computedInjectMany`, `di.computedInjectMaybe`, `di.computedInjectManySettled`, and each with meta.
- If injected `injectable` has lifecycle of `keyedSingleton`, different strategies also require the key as `instantiationParameter`.
- Inside the `instantiate` of a `getInjectable2`, every one of these returns a **factory** to call for the value. On the container itself the plain names return the value directly, and the factory-returning forms carry a `2` suffix (`inject2`, `injectMany2`, `injectMaybe2`, `injectWithMeta2`, `injectManyWithMeta2`, `injectMaybeWithMeta2`). See [Injectable2](#injectable2--curried-instantiation).

Different ways **To Inject**:
##### `di.inject`
- Not reactive, one-off.
- Returns exactly one instance of `injectable`.
- Throws if other amount of registrations are encountered, as that indicates a design mistake.

##### `di.injectMany`
- Not reactive (ie. not `computed` of MobX), one-off (ie. instances at the moment of injection, not an observation of also future registrations).
- Returns 0-n instances of all `injectables` implementing an `injectionToken`.

##### `di.injectMaybe`
- Not reactive, one-off.
- Returns the one instance implementing an `injectionToken` declared `zero-or-one`, or `undefined` when there is none.
- On the container this exists only as `di.injectMaybe2`, which returns a factory.

##### `di.injectWithMeta`, `di.injectManyWithMeta`, `di.injectMaybeWithMeta`
- As the three above, with each instance given as `{ instance, meta: { id } }`, where `id` is the namespaced id of the `injectable` the instance came from.

##### `di.computedInjectMany`, `di.computedInjectMaybe`, `di.computedInjectManySettled`
- Reactive: observing also future registrations and deregistrations, through MobX.
- Members of the `di` added by a [mixin](#mixins-of-the-di), which `registerMobX(di)` of `@ogre-tools/injectable-extension-for-mobx` registers. See [MobX: reactive ways To Inject](#mobx-reactive-ways-to-inject).

#### Side-effect
A unit-test with side-effects is not a unit-test, but instead an integration-test.

A side-effect is:
1. Anything slow (ie. slower than milliseconds).
2. Anything non-deterministic (eg. roll of dice, API-call, FS-access, console.log, any access to global state).

A container prevents side-effects from the start: injecting an `injectable` flagged with `causesSideEffects: true` throws `Tried to inject "some-injectable" from "some-container" when side-effects are prevented.`

That leaves two things to do with such an `injectable`:
1. In unit-tests, `di.override` it with a **test double** that has no side-effects.
2. Where side-effects are meant to happen, permit them: `di.permitSideEffects()` for the whole container, as an application does at startup, or `di.permitSideEffects(alias)` for one `injectable`, or for every implementation of an `injectionToken`.

#### `di.override`
A way to override an `injectable` or a single registration of an `injectionToken` with a `test double` to serve unit-testing. That can mean:
1. Overriding an `injectable` causing **side-effects** with a **test-double** not causing side-effects.
2. Normal mocking/stubbing/faking for unit-testing.

`di.override` is *imperative*, for ad-hoc test setup. What it can and cannot do:

- **It has to come before the first injection.** Overriding something that was already injected throws `Tried to override injectable "some-injectable", but it was already injected.`, also after a purge. It is not a way to swap an implementation at runtime.
- **The target has to be registered**, and a token has to have exactly one implementation. Anything else throws.
- **`di.unoverride(alias)`** restores the original. It throws when the alias was not overridden.
- **`di.earlyOverride(injectable, ...)`** overrides an `injectable` that is not registered yet, and takes effect once it is. It takes an `injectable`, not a token.
- **`di.override2` and `di.earlyOverride2`** are the same for a stub written in the curried shape of `getInjectable2`. See [Overriding](#overriding).
- **An instantiation decorator wraps an imperative override too.** So a declarative override (below) on the same target wins over an imperative one: it is a decorator that ignores what it wraps.

#### Override-as-injectable (declarative override)

A package can publish a "test stub" as a regular injectable that takes effect whenever it's registered. The stub is just an `instantiationDecoratorToken.for(target)`-tagged injectable whose decorator function ignores its argument and returns the stub:

```ts
// console-log.injectable.ts — production
export const consoleLogInjectable = getInjectable2({
  id: 'console-log',
  instantiate: () => (...args: unknown[]) => console.log(...args),
});

// console-log.override.test-injectable.ts — test stub
export const consoleLogOverrideInjectable = getInjectable2({
  id: 'override--console-log',
  tags: ['override'],
  injectionToken: instantiationDecoratorToken.for(consoleLogInjectable),
  // Decorator ignores its argument and replaces with a no-op:
  instantiate: () => () => _wrappedInstantiate => _di => (..._args: unknown[]) => {},
});

// Production opt-out — registered once in an early batch in production builds,
// not in test builds:
export const skipOverridesInProductionInjectable = getInjectable2({
  id: 'skip-overrides-in-production',
  injectionToken: registrationDecoratorToken.for('override'),  // tag-keyed
  instantiate: () => () => _registerSingle => _injectable => {
    /* drop the registration entirely */
  },
});
```

Key properties:

- **Targets injectables or tokens.** `instantiationDecoratorToken.for(target)` accepts either form; targeting a token applies the override to every registered implementer.
- **Order within one `di.register(...)` call does not matter.** An override registered in the same call as a registration decorator is in place before that decorator is first used, so it can override the decorator itself.
- **Tag-keyed registration-decorator dispatch.** `registrationDecoratorToken.for(tag)` (where `tag` is a string) fires for every injectable carrying that tag — the basis of the production opt-out shown above. The same primitive works for any other cross-cutting registration concern.
- **Declarative wins over imperative.** Instantiation decorators wrap an imperative `di.override` as well, and a declarative override ignores what it wraps, so with both on the same target the declarative one is what is injected.

#### Tagging of injection tokens

Injection tokens (both `getInjectionToken` and `getInjectionToken2`) accept `tags` just like injectables do, and a tag on a token fires tag-keyed decorators everywhere targeting the token itself with `.for(token)` would: registering, deregistering, instantiating or purging an implementer of the token, and injecting via the token as an alias.

```ts
const messageHandlerToken = getInjectionToken2<{ singleFactory: () => void }>({
  id: 'message-handler',
  cardinality: 'zero-or-many',
  tags: ['message-bus'],
})();

// Fires when any implementer of messageHandlerToken is registered:
export const auditRegistrationsInjectable = getInjectable2({
  id: 'audit-message-bus-registrations',
  injectionToken: registrationDecoratorToken.for('message-bus'),
  instantiate: () => () => registerToBeDecorated => injectable => {
    audit(injectable.id);
    registerToBeDecorated(injectable);
  },
});
```

Key properties:

- **Initial `injectionToken` tag.** Every token automatically carries the tag `'injectionToken'` (exported as the constant `injectionTokenTag`) before any custom tags, so any token can be targeted for decoration, e.g. `injectionDecoratorToken.for(injectionTokenTag)` decorates every token-based injection.
- **`.for()` children inherit tags.** A specific token created with `someToken.for(specifier)` carries the general token's tags, the same way it inherits `maxCacheSize`. Tags are deduped at dispatch, so a tag occurring on several chain levels fires its decorator once.
- **Built-in machinery tokens are untagged.** The exported decorator/callback tokens (`instantiationDecoratorToken`, `injectionDecoratorToken`, `registrationDecoratorToken`, `deregistrationDecoratorToken`, `instancePurgeCallbackToken`, `preInjectCallbackToken`, `registrationCallbackToken`, `deregistrationCallbackToken`) carry no tags — otherwise a decorator targeting `'injectionToken'` would decorate the decoration machinery itself and recurse.
- **Footgun.** Tagging a decorator injectable itself with a tag its own decorator type targets (e.g. an injection decorator carrying the very tag it decorates) recurses; don't do that.

#### Pre-inject callbacks

A pre-inject callback registers under `preInjectCallbackToken.for(target)` — targeting an injectable, a token, or a tag, with the same three dispatch dimensions as the decorator tokens — and fires **before** every matching inject operation with `(alias, kind, injectingInjectable)`, where `kind` is `'inject'` or `'injectMany'` and `injectingInjectable` is the injecting party: the injectable whose `instantiate` made the call, or the container root (`{ id, aliasType: 'container' }`) for injects made directly on `di`. Unlike an injection decorator, it does not wrap anything and its return value is ignored.

Key properties:

- **Fires before resolution, and before the checks of what is registered.** The callback fires even when nothing is registered for the alias, so it can register implementations on demand that the very same operation then observes — lazy registration. The one check that comes first is of [consumptions](#consumptions--declaring-what-an-injectable-may-inject): an injectable2 injecting a token it did not declare is refused before any callback fires.

```ts
const someFeatureToken = getInjectionToken2<{ singleFactory: () => Feature }>({
  id: 'some-feature',
  cardinality: 'one',
})();

export const registerFeatureOnDemandInjectable = getInjectable2({
  id: 'register-feature-on-demand',
  injectionToken: preInjectCallbackToken.for(someFeatureToken),

  // The `di` of the callback's own injectable registers the feature, into
  // the scope of that injectable.
  instantiate: (di) => () => () => {
    di.register(...featureInjectables);
  },
});

// Elsewhere, without registering the feature up front:
di.inject(someFeatureToken); // the callback registers just in time; this succeeds
```

- **Once per operation.** `di.inject` fires it once per call — including nested `di.inject` inside an `instantiate` and singleton cache hits (it is pre-*inject*, not pre-instantiation). `di.injectMany` fires it once for the whole call with the token alias; resolving the elements does not fire it again, and an `injectMany` of a token with zero registrations fires the callback and returns `[]` without throwing.
- **Ordering.** Pre-inject callbacks fire before injection decorators are applied.
- **Free when unused.** Like injection decorators, the wiring is swapped in only while at least one pre-inject callback is registered; containers without any pay no overhead.
- **Footgun.** A callback whose own injectable matches keys its callback type targets would recurse — the machinery tokens are exempt (untagged), user injectables are not. Also note the callback fires on *every* matching operation: a register-on-demand callback must be idempotent or deregister itself.

### Advanced
#### `injectableBunch`
Sometimes it's a chore to register many related `injectables` one by one. An `injectableBunch` is a group of `injectables` that can be registered together to orchestrate this more complex new behaviour. Typically an `injectableBunch` is the result of a factory function which removes said chore from creating similar repeated `injectables`.

```typescript
// bad musical band
export const someVocalistInjectable = getInjectable({
  id: "some-vocalist-bad",
  instantiate: (di) => (song) => sing(song),
  injectionToken: vocalistInjectionToken.for("finnish-folk"),
});

export const someDrummerInjectable = getInjectable({
  id: "some-drummer-bad",
  instantiate: (di) => (song) => hitDrums(song),
  injectionToken: drummerInjectionToken.for("finnish-folk"),
});

// good musical band
const getVocalistAndDrummerBandBunch = (bandKind) => getInjectableBunch({ 
    vocalistInjectable: getInjectable({
      id: `vocalist-for-${bandKind}`,
      instantiate: (di) => (song) => sing(song),
      injectionToken: vocalistInjectionToken.for(bandKind),
    }),

    drummerInjectable: getInjectable({
      id: `drummer-for-${bandKind}`,
      instantiate: (di) => (song) => hitDrums(song),
      injectionToken: drummerInjectionToken.for(bandKind),
    }),
});

// See, no chore :D
export const metalBandBunch = getVocalistAndDrummerBandBunch("metal");
```

#### Scopes

The `di` handed to an injectable's `instantiate` registers into a **scope** owned by that injectable. Anything registered through it belongs to the scope — what decides membership is *which* `register` was called, never when:

```ts
const someFeatureInjectable = getInjectable({
  id: "some-feature",

  instantiate: (di) => {
    // Registering right away, if the feature knows what it needs up front.
    di.register(someServiceInjectable);

    // Or handing its own registration out, to be called whenever.
    return { register: di.register };
  },
});

di.register(someFeatureInjectable);

const someFeature = di.inject(someFeatureInjectable);

// Long after the instantiation returned, and from outside the injectable —
// still the same scope.
someFeature.register(someOtherServiceInjectable);

di.injectManyWithMeta(someServiceToken)[0].meta.id; // "some-feature:some-service"
```

Instantiating the owner is only how its `di` is obtained; the scope keeps working for as long as something holds that `di`. There is no scope object and no scope API beyond it. (Older code sometimes carries a `scope: true` property on such an injectable; nothing reads it, and it has no effect.)

Key properties:

- **The namespaced id.** A scoped registration's id becomes `<owner-id>:<own-id>`, nesting one segment per level — an injectable registered by a scope that was itself registered by a scope reads `outer:inner:own-id`. The container's id is not part of it. That namespaced id is what appears in `meta.id` from `injectManyWithMeta`, in `di.getNumberOfInstances()` keys, in `di.validate()` reports, and in error messages naming the injecting party.
- **No isolation of resolution**, except for a token [bound to scope](#injection-tokens-bound-to-scope). This is the part worth being precise about: a scope affects identity, the registration tree and the `registeredInLocalScope*` queries — nothing else. Registrations are container-global, so a scoped injectable is injectable from the root container and from sibling scopes, `injectMany` on a token picks up implementations registered in any scope, and code inside a scope injects container-level things normally. The crispest statement of this is that `di.hasRegistrations(someToken)` is `true` for a scope-registered implementation while `di.registeredInLocalScope(someToken)` is `false`.
- **Uniqueness is per namespaced id.** Two different scopes may each register an injectable with the same bare id. Registering the same id twice *within* one scope throws `Tried to register multiple injectables for ID "some-scope:some-id"`.
- **Deregistration cascades.** Deregistering the owner deregisters everything its scope registered, to any depth, purging their instances on the way. Afterwards the same injectable objects can be registered again, in the same scope or elsewhere, and take a freshly computed namespaced id.
- **Querying a scope.** `di.registeredInLocalScope(alias)` asks whether something matching `alias` was registered *directly* by this scope; `di.registeredInLocalScopeSubtree(alias)` asks whether it was registered anywhere below it, at any depth. Both exist on the container, where the scope in question is the container itself — note that `registeredInLocalScopeSubtree` on the container is therefore equivalent to `hasRegistrations`, everything being in the container's subtree. The exception is a token [bound to scope](#injection-tokens-bound-to-scope) contributed to only within a scope: it is in the container's subtree, while `hasRegistrations` answers for what is there for the container itself.
- **`di.sourceNamespace`** is the namespace of whatever is injecting you, not your own — the namespaced id of the consuming injectable with its last segment removed, or `undefined` when the consumer is at container level. Its intended use is as a `keyedSingleton` key, giving one instance per consuming namespace:

```ts
const someLoggerInjectable = getInjectable({
  id: "some-logger",
  instantiate: (di) => createLogger({ prefix: di.sourceNamespace }),
  lifecycle: lifecycleEnum.keyedSingleton({
    getInstanceKey: (di) => di.sourceNamespace,
  }),
});
```

  Be aware it is `undefined` for anything resolved through `injectMany`, where the token stands in as the injecting party rather than the consumer.

- **`di.id`, `di.scopeIds` and `di.scopedId`** (on the `di` of a `getInjectable2`) are your *own* identity and place in the tree, as opposed to the consumer's: your id, the ids of the scopes you were registered under, outermost first and the immediate owner last, and the two together — the segments of your namespaced id. The scope pair walks the registration tree on every read and hands back a fresh array, so read them once. Two scopes registering an injectable of the same bare id get two instances, and this is how each tells which one it is, no matter who injects it:

```ts
const someLoggerInjectable = getInjectable2({
  id: "some-logger",
  instantiate: (di) => () => createLogger({ prefix: di.scopedId.join(":") }),
});
```

- **A registration can key its token by its scope.** `injectionToken` may be a function of the scope the injectable is registered under, `({ scopeIds }) => someToken.for(...)`, resolved once at registration with the same `scopeIds` the injectable's own `di.scopeIds` will read as. This is for token families whose specifier must be unique per scope without the scope's author spelling it: two scopes registering the same shape of injectable end up under two different specific tokens, and neither had to invent a globally unique name. The function is called once per registration and must return a token; deregistering forgets the resolution, so registering again elsewhere resolves afresh. Registration and deregistration callbacks receive the resolved token as their second argument, since the injectable alone would only show them the function. A deregistration callback also receives the namespaced id the injectable had, as its third.

```ts
const exportToolbarItemInjectable = getInjectable2({
  id: "export-toolbar-item",
  instantiate: (di) => () => createExportItem(),
  injectionToken: ({ scopeIds }) => toolbarItemInjectionToken.for([...scopeIds, "export"].join(":")),
});
```

- **`di.purge` means two different things.** On the container it purges instances globally. On the `di` inside an `instantiate` it is restricted to the scope: the owner's own instances and those of the injectables it registered directly, and it throws `Tried to purge "some-id" from "some-owner", but it is not within its registration context tree.` for anything else. Neither form removes registrations — only instances.
- **Footgun: a scope belongs to the injectable, not to the instance.** The owner's identity is the injectable object, so a `transient` or `keyedSingleton` owner does not get a fresh scope per instantiation. Its second instantiation re-runs the same `di.register` calls and throws `Tried to register same injectable multiple times: "some-owner:some-id"`. The same happens after `di.purge` of a singleton owner, since purging drops the instance but keeps the registrations, so re-injecting re-runs `instantiate`. Scopes are a structural mechanism for features, not a per-instance one.
- **Footgun: cardinality bounds are container-wide.** Two scopes cannot each register their own implementation of a token declared `one` or `zero-or-one`; the second registration is rejected regardless of which scope it is in. A token [bound to scope](#injection-tokens-bound-to-scope) is the exception: its bound is counted per scope.

#### Composite keys of keyed singletons
Sometimes a single parameter is not enough to uniquely identify an instance of a `keyedSingleton` injectable. For that, a composite key can be used.

```typescript
const someInjectable = getInjectable({
  id: "some-id",

  instantiate: () => ({
    some: "instance",
  }),

  lifecycle: lifecycleEnum.keyedSingleton({
    getInstanceKey: (di, param: string[]) => getKeyedSingletonCompositeKey(...param),
  }),
});

di.register(someInjectable);

const actualInstance1 = di.inject(someInjectable, ["some-key-1", "some-key-2"]);
const actualInstance2 = di.inject(someInjectable, ["some-key-1", "some-key-2"]);

expect(actualInstance1).toBe(actualInstance2);
```

#### Specificity of `injectionTokens`
Sometimes there can be more specific versions of a general `injectionToken`. This is made possible by using specifiers to create specific tokens from general ones. See examples below.

"In **general** I am a Hollywood-actress, and I thus have a method for acting, but more **specifically** I have a method for singing as well, meaning I can also be injected in musicals".

##### Example: Specific token using a primitive specifier
```typescript
const someGeneralToken = getInjectionToken<boolean>({ id: "some-functionality" });

const someInjectable1 = getInjectable({
  // ...
  instantiate: (di) => true,
  // Note: .for() creates a specific token from a more general one.
  injectionToken: someGeneralToken.for("some-specifier-1")
});

const someInjectable2 = getInjectable({
  // ...
  instantiate: (di) => false,
  injectionToken: someGeneralToken.for("some-specifier-2")
});

// This returns true
const actual = di.inject(someGeneralToken.for("some-specifier-1"));
```

##### Example: Specific token using a typed specifier
```typescript
type HappyValidator<T> = (toBeValidated: T) => boolean;

// A token for a sad validator only knows "any" as the type to be validated.
const sadValidatorInjectionToken = getInjectionToken<HappyValidator<any>>({
  id: "sad-validator",
});

// A token for a happy validator is able to infer more specific types from a typed specifier.
const happyGeneralValidatorInjectionToken = getInjectionToken<
  // For general token, the type of validator is unknown
  HappyValidator<unknown>,
  // No instantiation parameter in this example
  void,
  <S extends TypedSpecifierWithType<"validatable">>(
    specifier: S,
  ) => SpecificInjectionToken<
    // For the more specific token, the type of validator is inferred from the typed specifier
    HappyValidator<TypedSpecifierType<"validatable", S>>
  >
>({
  id: "happy-validator",
});

// A typed specifier for something that is (among other things) "validatable" as string.
const devNameSpecifier = getTypedSpecifier<{
  validatable: string;
  otherThing: boolean;
}>()("dev-names");

const someValidatorInjectable = getInjectable({
  id: `some-happy-validator`,
  // Input is inferred as string already
  instantiate: (di) => (input) => input === "stevan",
  
  injectionToken: happyGeneralValidatorInjectionToken.for(
    // Note: a typed specifier with no definition for "validatable" would cause a type error here already.
    devNameSpecifier
  ),
});

// Type of "validate" is inferred as (toBeValidated: string) => boolean
const validate = di.inject(happyGeneralValidatorInjectionToken.for(devNameSpecifier));

expect(validate("stevan")).toBe(true);
expect(validate("torvalds")).toBe(false);
// Type error, 42 is not a string.
expect(validate(42)).toBe(false);
```

### Injectable2 — Curried Instantiation

`getInjectable2` is an evolution of `getInjectable` that uses **curried instantiation**: `instantiate` receives only `di` and returns a **factory function**. The factory's parameters become the injection parameters, and its return value becomes the instance. This gives full generic and variadic parameter support in TypeScript.

All v2 APIs are **cross-compatible** with v1 — old and new injectables coexist in the same container.

| | v1 (`getInjectable`) | v2 (`getInjectable2`) |
|---|---|---|
| **Instantiate shape** | `(di, param?) => instance` | `(di) => (...params) => instance` |
| **Lifecycle** | `singleton`, `keyedSingleton`, `transient` | keyed singleton (default), `transient: true` |
| **Parameters** | Single instantiation parameter | Variadic (multiple parameters) |
| **Generic support** | Limited | Full — factory type flows through |

#### Basic usage

```ts
// Non-parametric singleton
const configInjectable = getInjectable2({
  id: "config",
  instantiate: (di) => () => ({ port: 3000 }),
});

di.register(configInjectable);
const config = di.inject(configInjectable); // { port: 3000 }
```

```ts
// Parametric keyed singleton — same params = same instance
const userInjectable = getInjectable2({
  id: "user",
  instantiate: (di) => (id: string) => ({ id, name: `User ${id}` }),
});

di.register(userInjectable);
const user1 = di.inject(userInjectable, "alice");
const user2 = di.inject(userInjectable, "alice");
expect(user1).toBe(user2); // same instance — keyed singleton
```

```ts
// Transient — new instance every time
const requestInjectable = getInjectable2({
  id: "request",
  instantiate: (di) => () => ({ timestamp: Date.now() }),
  transient: true,
});
```

```ts
// Multiple parameters
const greetInjectable = getInjectable2({
  id: "greet",
  instantiate: (di) => (name: string, greeting: string) => `${greeting}, ${name}!`,
});

di.register(greetInjectable);
di.inject(greetInjectable, "Alice", "Hello"); // "Hello, Alice!"
```

#### Injecting dependencies inside `instantiate`

Inside the `instantiate` of `getInjectable2`, `di.inject` and `di.injectMany` return **factory functions** (not raw instances). Call the factory to get the value. Injecting another injectable by reference, as below, needs nothing declared; injecting an *injection token* does — see [Consumptions](#consumptions--declaring-what-an-injectable-may-inject):

```ts
const depInjectable = getInjectable2({
  id: "dep",
  instantiate: (di) => (name: string) => `hello-${name}`,
});

const serviceInjectable = getInjectable2({
  id: "service",
  instantiate: (di) => {
    const getDep = di.inject(depInjectable);  // returns the factory
    return () => getDep("world");             // call the factory
  },
});

di.register(depInjectable, serviceInjectable);
di.inject(serviceInjectable); // "hello-world"
```

This also works with v1 dependencies — they are auto-wrapped into factories:

```ts
const oldDep = getInjectable({
  id: "old-dep",
  instantiate: () => "old-value",
});

const newService = getInjectable2({
  id: "new-service",
  instantiate: (di) => {
    const getOld = di.inject(oldDep);  // returns () => "old-value"
    return () => `using-${getOld()}`;
  },
});
```

#### `getInjectionToken2` — Contracts for factories

```ts
const serviceToken = getInjectionToken2<{ singleFactory: (id: string) => ServiceResult }>({
  id: "service",
  cardinality: "one",
})();

const implInjectable = getInjectable2({
  id: "impl",
  injectionToken: serviceToken,
  instantiate: (di) => (id) => ({ id, status: "ok" }),
});

di.register(implInjectable);

di.inject(serviceToken, "abc");       // { id: "abc", status: "ok" }
```

The trailing `()` takes an optional `specificInjectionTokenFactory` — the token's `.for()` factory, whose type is inferred from the factory itself instead of being spelled out as a type argument. Passing one gives the token a `.for()`; omitting it, as above, gives a token with no `.for()` at all.

Passing a `specificInjectionTokenFactory` also makes the token **abstract**: nothing can be registered against it directly, only against `.for(specifier)`, and `di.inject` of it throws. `di.injectMany` of it still works, and gives the implementations of all its `.for()` children. A token only ever needs a factory when it's meant to be implemented exclusively that way, so this is automatic — there's no separate "abstract" creator to opt into:

```ts
type Format = { singleFactory: (x: number) => string };

const abstractToken = getInjectionToken2<Format>({
  id: "formatter",
  cardinality: "zero-or-many",
})((specifier: string) =>
  // A specific token is made with `speciality`, and declares its cardinality
  // as any token does; here "one", where the general token is of many.
  getInjectionToken2<Format>({
    id: specifier,
    speciality: specifier,
    cardinality: "one",
  })(),
);

const currencyFormatter = getInjectable2({
  id: "currency-formatter",
  injectionToken: abstractToken.for("currency"),
  instantiate: (di) => (amount) => `$${amount.toFixed(2)}`,
});
```

#### Cardinality of injection tokens

Every v2 token declares how many implementations it expects, and that decides the one way it can be consumed. Which way that is, is enforced by the types; the bounds themselves are enforced at runtime, as told below the table:

The table names the members of the root container. `inject` and `injectMany` there are eager — they hand back instances — while the factory-returning forms carry a `2` suffix: `inject2`, `injectMany2`, `injectMaybe2`. A `zero-or-one` token has only the factory-returning form, since presence has to be resolved when the factory is called. Inside an `instantiate` every member is factory-returning, so there the names are plain: `inject`, `injectMany`, `injectMaybe`.

| Cardinality | Consumed with | Yields |
| --- | --- | --- |
| `one` | `di.inject` | the instance |
| `zero-or-one` | `di.injectMaybe2` | the instance, or `undefined` |
| `zero-or-many` | `di.injectMany` | every instance |
| `one-or-many` | `di.injectMany` | every instance, at least one |

```ts
const themeToken = getInjectionToken2<{ singleFactory: () => Theme }>({
  id: "theme",
  cardinality: "zero-or-one",
})();

const getTheme = di.injectMaybe2(themeToken);

getTheme();                  // Theme | undefined
di.inject(themeToken);       // type error — use injectMaybe2
```

Key properties:

- **Enforced from both ends.** Upper bounds are enforced when registering: a second implementation of a `one` or `zero-or-one` token is rejected there, so it cannot be violated later. Lower bounds are checked by [`di.validate()`](#divalidate), since registration order must not matter.
- **Counted per token, not per family.** The bound counts implementations registered against that exact token, so `someToken.for("a")` and `someToken.for("b")` each get their own — specialization is never outlawed by the general token's bound.
- **Declared per token, by `.for()` children too.** A family whose specific tokens have a different arity than its general one is common — many implementations under the general token, exactly one per specifier — and the factory that builds the specific tokens declares their cardinality, the same way any token declares its own:

```ts
type Handle = { singleFactory: (event: Event) => void };

const handlerToken = getInjectionToken2<Handle>({
  id: "handler",
  cardinality: "zero-or-many",   // all handlers
})((specifier: string) =>
  getInjectionToken2<Handle>({
    id: specifier,
    speciality: specifier,
    cardinality: "one",          // one handler per event kind
  })(),
);

di.injectMany(handlerToken);            // every handler
di.inject(handlerToken.for("click"));   // the click handler
```

  A specific token of the same arity as its general one declares that cardinality again. One made with no cardinality is deprecated: at runtime it takes its general token's, but its type cannot, since `.for()` keeps the signature of the factory it was given. So the type does not say which cardinality the token is of, and the `di` of an injectable2 refuses it in every way to inject.

- **Resolved per call.** The factories returned by `injectMany2` and `injectMaybe2` re-resolve on every invocation, so an implementation registered later starts being returned, and one deregistered stops being.
- **Footgun.** `injectMaybe2` cannot distinguish "nothing registered" from "the implementation returned `undefined`". If that difference matters, return a wrapper the implementation can fill.

#### Injection tokens bound to scope

A token created with `boundToScope: true` is resolved by [scope](#scopes): a contribution to it is there only for what is registered in the scope that contributed it, or in a scope within that one. The container is the outermost scope, so what the container contributes is there for everything.

This is for handing each scope its own implementation of the same contract, without the scope saying which one it wants. Whatever registers the scopes puts one implementation into each, and code in a scope injects the token as it would any other:

```ts
const sendRequestToken = getInjectionToken2<{ singleFactory: () => SendRequest }>({
  id: "send-request",
  cardinality: "one",
  boundToScope: true,
})();

// Registered into each plugin's scope by whatever loads the plugins, closing
// over what it knows of the plugin. A fresh injectable for each scope.
const getSendRequestOf = (plugin: Plugin) =>
  getInjectable2({
    id: "send-request",
    instantiate: () => () => (request) => sendAs(plugin.name, request),
    injectionToken: sendRequestToken,
  });

// In a plugin. It gets the implementation of its own scope, and has no way to
// name another's.
const somePluginInjectable = getInjectable2({
  id: "some-plugin-functionality",
  consumptions: [sendRequestToken],
  instantiate: (di) => () => di.inject(sendRequestToken)(),
});
```

Key properties:

- **Cardinality is counted over what is there for the party injecting.** Each of two scopes beside each other can contribute its own implementation of a `one` token. A scope and a scope within it cannot, nor can a scope and the container: something would see both, so the second registration is rejected, as it is for any token. With `zero-or-many`, a consumer gets the contributions of the container, of its scope and of every scope its scope is within, in the order they were registered.
- **From outside, it is as if nothing were registered.** Injecting a `one` token from where no contribution is there for you throws `Tried to inject non-registered injectable`, `injectMany` gives an empty array, and [`di.validate()`](#divalidate) reports a consumer that nothing is there for. This is what keeps a `one` token meaningful when several scopes each contribute one.
- **Resolution follows where the consumer is registered, never who called it.** A singleton registered in the container that injects the token gets what is there for the container, whichever scope's code asked for the singleton. Whatever injects on behalf of a scope has to be registered in that scope.
- **A `.for()` child is bound when its family is.**
- **Decorators and callbacks follow scope too**, when they target the token or a contribution to it, by token, by injectable or by tag. One registered in a scope applies only within that scope; one registered in the container applies to all.
  - Decorators of instantiation, registration and deregistration, and callbacks of instance purge, follow the scope of the contribution: a scope can decorate its own contribution, not another scope's.
  - Decorators of injection and pre-inject callbacks follow the scope of the party injecting: a scope sees and alters only what its own code injects.
  - Callbacks of registration and deregistration, which target nothing, are told of a contribution only when it is registered within their scope. They are told of everything else as before.
- **Reactive injects are members of the `di` of the injecting party.** `registerMobX` of `@ogre-tools/injectable-extension-for-mobx` gives every `di` its own `computedInjectMany`, `computedInjectMaybe`, `computedInjectManySettled` and their `WithMeta` variants (see [MobX: reactive ways To Inject](#mobx-reactive-ways-to-inject)). They inject as the party whose `di` they are read from, so they serve a token bound to scope like any other. The older helpers that are *injected* (`computedInjectMany2InjectionToken` and the like) inject from an injectable of the container, for whoever calls them, so they refuse a token bound to scope.

```ts
const somePluginInjectable = getInjectable2({
  id: "some-plugin-functionality",
  consumptions: [someTokenBoundToScope],

  instantiate: (di) => {
    const getContributions = di.computedInjectMany(someTokenBoundToScope);

    return () => computed(() => getContributions().length);
  },
});
```

- **The hooks of `@ogre-tools/injectable-react` refuse a token bound to scope.** `useInject` and `useInject2` inject from the container given to the React context, which is in no scope. An injectable component (`getInjectableComponent2`) that declares the token in its `consumptions` is given its own `di` as the prop `di`, and injects the token through it as itself, wherever it is rendered.
- **`di.hasRegistrations` and `di.getNumberOfRegistrations` answer for the container**, wherever they are called from: they are shared by everything and know no scope. Use `injectMany` or `injectMaybe` to find out what is there for you.
- **Injecting a contribution by reference is not affected.** Binding is about resolving the token. Whoever holds the injectable itself can inject it from anywhere, which is how tests and the code that registered it reach it.
- **It is not a security boundary on its own.** Code that can reach the container, or another scope's injectables, can still reach what is in them. It makes the right implementation the only one a scope is handed, not the only one it could obtain.

#### Consumptions — declaring what an injectable may inject

An injectable2 declares the injection tokens it injects. This is what makes it safe to keep tokens and implementations in separate packages: the contract a package depends on is written down, so a composition root that forgot to register an implementation can be caught before anything runs.

```ts
const someConsumer = getInjectable2({
  id: "some-consumer",
  consumptions: [serviceToken, themeToken],

  instantiate: (di) => {
    const getService = di.inject(serviceToken);
    const getTheme = di.injectMaybe(themeToken);

    return () => render(getService("abc"), getTheme());
  },
});
```

Key properties:

- **Declaring nothing means injecting no tokens.** An injectable with no `consumptions` can still inject other *injectables* — passing an injectable by reference already implies a dependency on wherever it lives. A token is the case where the implementation may come from a package this one does not depend on, which is the whole point of declaring.
- **Enforced twice over.** `instantiate`'s `di` only accepts what was declared, so an undeclared inject does not compile. The container also checks at runtime, which catches plain-JS callers and — since the compile-time layer is structural — a token that merely has the same shape as a declared one.
- **Declaring a token covers its `.for()` derivatives.** That is what makes a specifier only known at runtime declarable at all. The walk is upwards only: declaring `someToken.for("a")` does not permit injecting `someToken`.
- **Leave `di` unannotated.** Its type comes from the `consumptions` array, contextually. For an `instantiate` written as a named function elsewhere, annotate it `ConsumptionDi<typeof someToken>`.
- **Footgun.** The array is evaluated when the injectable is created, so two injectables in one module that consume each other need declaration-order care — put a token between them, or keep the reference lazy inside `instantiate`.

#### `di.validate()`

Checks every registered injectable2's declared consumptions against what is actually registered, without instantiating anything:

```ts
di.register(...tokenPackage, ...implementationPackage);

di.validate();
// throws if, say, nothing implements a token declared "one":
// Tried to validate container "some-container", but found violations:
//  - Injectable "some-consumer" consumes injection token "some-service-token" with cardinality "one", but it has no registrations.
```

Key properties:

- **One error for the whole container.** Every violation is listed at once, so a composition root is fixed in one pass rather than one failed inject at a time. A cheap test per composition root — register everything, validate — is the intended use.
- **Nothing is instantiated.** Side effects do not fire and parametric factories are never called, unlike a smoke test that injects everything.
- **Says what it could not check.** The returned report separates injectables whose consumptions were checked from v1 injectables, which declare nothing, and lists declared v1 tokens as unverifiable — they carry no cardinality, so there is no arity to check. Residual runtime risk stays visible instead of counting as verified.
- **Holds no state.** Registering afterwards works, and validating again reflects it.
- **Footgun.** A token whose `.for(specifier)` is built from a runtime value can only be validated at the general token's granularity: validation confirms the family has an implementation, not that one exists for every specifier the code will ask for.

#### Overriding

Both `override2` (curried) and `override` (v1-shape) work on v2 injectables:

```ts
const fooInjectable = getInjectable2({
  id: "foo",
  instantiate: (di) => (name: string) => `original-${name}`,
});

di.register(fooInjectable);

// v2-style override (curried)
di.override2(fooInjectable, (di) => (name) => `stub-${name}`);

// v1-style override also works
di.override(fooInjectable, (di, name) => `stub-${name}`);
```

#### Meta-data injection

```ts
// Without the override above:
di.injectWithMeta(fooInjectable, "test");
// { instance: "original-test", meta: { id: "foo" } }

// For a token of many, such as the `handlerToken` above:
di.injectManyWithMeta(handlerToken, someEvent);
// [{ instance: /* what that handler returned */, meta: { id: "some-handler" } }, ...]
```

`meta.id` is the namespaced id of the injectable the instance came from.

#### LRU caching (`maxCacheSize`)

Limits how many keyed-singleton instances are cached. When the limit is reached, the least recently used entry is evicted:

```ts
const cacheableInjectable = getInjectable2({
  id: "cacheable",
  maxCacheSize: 2,
  instantiate: (di) => (key: string) => ({ key }),
});

di.register(cacheableInjectable);

const a = di.inject(cacheableInjectable, "a");
di.inject(cacheableInjectable, "b");
di.inject(cacheableInjectable, "c"); // evicts "a"

di.inject(cacheableInjectable, "a") !== a; // true — a was evicted
```

`maxCacheSize` can also be set on `getInjectionToken2` to apply as a default for all implementations. An injectable's own `maxCacheSize` takes precedence.

#### Purging by key

Selectively purge cached instances by key or key prefix:

```ts
const obj = getInjectable2({
  id: "obj",
  instantiate: (di) => (category: string, id: string) => ({ category, id }),
});

di.register(obj);

di.inject(obj, "a", "1");
di.inject(obj, "a", "2");
di.inject(obj, "b", "1");

di.purge(obj, "a");           // purges all instances with prefix "a" → ("a","1") and ("a","2")
di.purge(obj, "a", "1");      // purges only the specific composite key ("a","1")
di.purge(token);              // purges all implementations of a token
di.purge(token, "a");         // purges key "a" across all implementations of a token
```

#### Mixins of the `di`

A mixin gives more members to the `di` an injectable2 is instantiated with: typically ways to inject that the core does not have, such as the reactive ones of the MobX extension. A container registers the mixins it wants, and from then on every `di` of that container has their members.

```ts
import { createContainer, getDiMixin, getInjectable2 } from "@ogre-tools/injectable";

// A member is a function of the `di` it is read from.
const injectUpperCasedMixin = getDiMixin({
  id: "inject-upper-cased",

  members: {
    injectUpperCased: (di) => (alias) => () => di.inject(alias)().toUpperCase(),
  },
});

const di = createContainer("some-container");

di.registerMixin(injectUpperCasedMixin);

const greetingInjectable = getInjectable2({
  id: "greeting",
  instantiate: () => () => "hello",
});

const shoutInjectable = getInjectable2({
  id: "shout",

  instantiate: (di) => {
    const getGreeting = di.injectUpperCased(greetingInjectable);

    return () => getGreeting();
  },
});

di.register(greetingInjectable, shoutInjectable);

di.inject(shoutInjectable); // "HELLO"
```

Key properties:

- **Registered explicitly, for one container.** A mixin does nothing until `di.registerMixin(someMixin)`. Another container does not have its members. Only the container registers mixins: the `di` of an injectable has no `registerMixin`.
- **Present in every `di` of the container.** The `di` each injectable2 is instantiated with, the `di` of an override of one, and the container's own. A `di` made before the mixin was registered has the members too. The `di` of an injectable of the older kind (`getInjectable`) does not.
- **A member acts as the party whose `di` it is read from.** What it injects is injected as that party: a token that party did not declare in its [consumptions](#consumptions--declaring-what-an-injectable-may-inject) is refused, and a token [bound to scope](#injection-tokens-bound-to-scope) resolves to what is there for that party. This is what a helper that is itself injected cannot do, since it injects as its own injectable.
- **A member can be taken off the `di`.** `const { injectUpperCased } = di` works, as it does for the `di`'s other members.
- **Read from the container itself, a member is given the container**, spelled as the `di` of an injectable2 is: every way to inject returns a factory, and `scopeIds` is empty.
- **Names cannot collide.** Registering throws for a member named as a member of the `di`, or of another mixin, already is. A mixin that is refused adds nothing.
- **Registering the same mixin again does nothing.** Mixins outlast `di.purgeAllButOverrides()`, so setup code that runs again after one, as in a test that starts its application again, can register its mixins with the rest.
- **Costs nothing where it is not used.** The members live on what every `di` of the container shares, so making a `di` costs the same with no mixin as with many, and a member is called only when it is read.
- **Typing.** The package that has a mixin declares its members on the `di`, by declaration merging:

```ts
declare module "@ogre-tools/injectable" {
  // The `di` an injectable2 is instantiated with. `Cons` is what it declared.
  interface ConsumptionDi<Cons extends Consumption = never> {
    injectUpperCased: (alias: Injectable2<() => string>) => () => string;
  }

  // The container's own `di`.
  interface DiContainer {
    injectUpperCased: (alias: Injectable2<() => string>) => () => string;
  }
}
```

  A member that takes tokens narrows them to the declared consumptions with `Consumable<Cons>`, as the MobX extension's members do.

- **Footgun: the types are wider than the registration.** The declared members show wherever that package is part of the program, also for a container that did not register the mixin. There the member is `undefined`, and calling it fails with `di.someMember is not a function`. The cure is to register the mixin in that container.

#### More of the container

- **`di.deregister(...injectables)`** removes registrations, and the instances with them. Injecting afterwards throws as for anything not registered. It takes injectables and bunches, not tokens, and throws for something that is not registered. Deregistering also drops an override of what is deregistered.
- **`di.purge()`** with no arguments purges every instance in the container. Registrations stay.
- **`di.purgeAllButOverrides()`** removes every registration and instance, and keeps the overrides, so what is registered again is still overridden.
- **`di.getNumberOfInstances()`** gives the number of remembered instances by namespaced id. Transients are never among them.
- **`di.hasRegistrations(alias)` and `di.getNumberOfRegistrations(alias)`** tell whether, and how many, registrations there are for an injectable or a token.
- **`isInjectable`, `isInjectionToken`, `isInjectableBunch`** are type guards for telling the three apart.
- **One instance for each container.** The same injectable registered in two containers has an instance in each.
- **Keys that are objects are held weakly.** An instance of a keyed singleton whose key, or any object in a composite key, is no longer referenced can be garbage-collected.

#### Decorators and callbacks

Each of these is contributed as an injectable implementing a token made with `.for(target)`, where the target is an injectable, an injection token, or a tag. Targeting a token reaches the implementations of its `.for()` children too.

| Token | What a contribution does |
| --- | --- |
| `injectionDecoratorToken` | Wraps every inject of the target, a remembered instance included. |
| `instantiationDecoratorToken` | Wraps `instantiate` of the target, so it runs once for a remembered instance. The basis of [declarative overrides](#override-as-injectable-declarative-override). |
| `registrationDecoratorToken` | Wraps the registration of the target: it can go on with it, drop it, or keep it for later. |
| `deregistrationDecoratorToken` | The same for deregistration. |
| `preInjectCallbackToken` | Is called before each inject of the target. See [Pre-inject callbacks](#pre-inject-callbacks). |
| `instancePurgeCallbackToken` | Is called with each remembered instance of the target as it is purged, deregistered, or evicted by `maxCacheSize`. |
| `registrationCallbackToken`, `deregistrationCallbackToken` | Are called for each registration and deregistration. These two target nothing: there is no `.for()`. |

#### Global instantiation callbacks

`di.addGlobalInstantiationCallback(callback)` wraps every instantiation in the container, for what has no single target: adding the id to a thrown error, timing, logging. It is the deliberate exception to the hooks above, a plain function on the container instead of a token, because injecting a callback is itself an instantiation, which a callback for all of them would wrap.

```ts
const dispose = di.addGlobalInstantiationCallback((id, proceed) => {
  try {
    proceed();
  } catch (error) {
    throw new Error(`Tried to instantiate "${id}"`, { cause: error });
  }
});
```

- A callback is told the namespaced id of what is instantiated, and has it instantiated by calling `proceed()`, exactly once and before it returns. It never sees the `di`, the parameters or the instance, which may be a secret: `proceed()` returns nothing, and what the callback returns is never handed on: it is looked at only to tell whether the callback is async.
- Not proceeding, proceeding twice (even catching the error of the second), proceeding after returning, or swallowing the error of the instantiation makes the inject throw. Each callback has a proceed of its own: what an outer callback proceeds with is the callbacks within it, and the same holds for it.
- A callback can be async, but an inject is synchronous, so it counts as returning at its first `await`: it must proceed before that, and cannot wrap the error of the instantiation, which the inject then throws as it is. One throwing before it proceeds makes the inject throw that it either threw or awaited, its error left to its promise. What it throws after proceeding, before the `await` or after it, never reaches the inject: like what it does after the `await`, such as reporting a timing, it is its own to handle.
- It is called for each instantiation, not for a remembered instance. The decorators of what is instantiated are instantiated within it.
- A callback that is not async throwing after proceeding makes the inject throw its error, and the instance is not remembered: the next inject instantiates again, side effects included, as it would after an instantiation that threw.
- Callbacks compose, the first added outermost. Adding the same function again wraps again, and each disposer removes exactly its own add. Callbacks stay through purges.
- Only the container has it, not the `di` an injectable is instantiated with.
- A callback must not inject from the container it wraps: what that instantiates is wrapped too, so the callback is called again, and for anything not yet instantiated without end.

#### Annotating tokens in TypeScript

A token is annotated with the same bag of slots it is created with:

```ts
import type { InjectionToken2, ManyInjectionToken2, SingleInjectionToken2 } from "@ogre-tools/injectable";

// A token of some cardinality whose implementations are `() => string`.
type SomeToken = InjectionToken2<{ singleFactory: () => string }>;

// Shorthands for a token of one cardinality.
type SomeSingleToken = SingleInjectionToken2<() => string>;
type SomeManyToken = ManyInjectionToken2<() => string>;
```

`MaybeInjectionToken2` and `NonEmptyManyInjectionToken2` are the shorthands for `zero-or-one` and `one-or-many`.

### Extensions:
#### MobX: Reactive ways To Inject

`@ogre-tools/injectable-extension-for-mobx` adds reactive ways to inject: they observe registrations and deregistrations, so what they give follows what is registered. `registerMobX(di)` sets a container up for them.

They are members of the `di`, added by a [mixin](#mixins-of-the-di): `di.computedInjectMany`, `di.computedInjectMaybe`, `di.computedInjectManySettled`, and each with meta. See the README of that package.

#### React: injecting in UI-code

`@ogre-tools/injectable-react` makes a React component an injectable. A component made with `getInjectableComponent2` declares what it injects as `consumptions`, and is given its own `di` as a prop, the way `instantiate` of any injectable2 is given one. Hooks (`useInject`, `useInject2`) are there for components that are not injectables. See the README of that package.
