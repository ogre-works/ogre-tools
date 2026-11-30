import { expectError, expectType } from "tsd";

import { createContainer, getInjectionToken, getInjectionToken2, type InjectionInstanceWithMeta, type InjectionToken2 } from "@ogre-tools/injectable";

import type { IComputedValue } from "mobx";

import {
  computedInjectMany2InjectionToken,
  computedInjectManyInjectionToken,
  computedInjectManyWithMeta2InjectionToken,
  computedInjectManyWithMetaInjectionToken,
  computedInjectMaybe2InjectionToken,
  computedInjectMaybeInjectionToken,
  computedInjectMaybeWithMeta2InjectionToken,
  computedInjectMaybeWithMetaInjectionToken,
} from ".";

const di = createContainer("some-container");

// ---------------------------------------------------------------------------
// Shared tokens used across scenarios
// ---------------------------------------------------------------------------

// v1 InjectionToken without instantiation parameter
export const someInjectionToken = getInjectionToken<string>({
  id: "some-injection-token",
});

// v1 InjectionToken with instantiation parameter
export const someInjectionTokenWithParameter = getInjectionToken<string, number>({
  id: "some-injection-token-with-parameter",
});

// v2 InjectionToken2 for a non-parametric factory
const someToken2 = getInjectionToken2<{ singleFactory: () => string }>({
  cardinality: 'zero-or-many', id: "some-token2" })();

// v2 InjectionToken2 for a parametric factory
const someParamToken2 = getInjectionToken2<{ singleFactory: (key: string) => number }>({
  cardinality: 'zero-or-many',
  id: "some-param-token2",
})();

// The maybe-helpers take a token declared 'zero-or-one', so each many-token
// above has a maybe-sibling here.
const someMaybeToken2 = getInjectionToken2<{ singleFactory: () => string }>({
  id: "some-maybe-token2",
  cardinality: 'zero-or-one',
})();

const someParamMaybeToken2 = getInjectionToken2<{ singleFactory: (key: string) => number }>({
  id: "some-param-maybe-token2",
  cardinality: 'zero-or-one',
})();

// v2 InjectionToken2 for a GENERIC factory — its T is decided at invocation time.
// Explicit ManyFactory carries <T> through the many-shape, so helpers that
// return ManyFactory preserve the generic at call time.
const someGenericToken2 = getInjectionToken2<{
  singleFactory: <T>(value: T) => T;
  manyFactory: <T>(value: T) => T[];
  singleMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>;
  manyMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>[];
}>({
  cardinality: 'zero-or-many',
  id: "some-generic-token2",
})();

// Its maybe-sibling carries the maybe-shape explicitly, which is what lets the
// generic survive computedInjectMaybe2.
const someGenericMaybeToken2 = getInjectionToken2<{
  singleFactory: <T>(value: T) => T;
  maybeFactory: <T>(value: T) => T | undefined;
  singleMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>;
  maybeMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T> | undefined;
}>({
  id: "some-generic-maybe-token2",
  cardinality: 'zero-or-one',
})();

// ===========================================================================
// SECTION 1
// Instance-returning helpers (computedInjectMany / WithMeta / Maybe) with v1 tokens.
// These helpers take `(token, ...params)` and return an IComputedValue of the
// instance array / meta-wrapped array / maybe-instance.
// ===========================================================================

const computedInjectMany = di.inject(computedInjectManyInjectionToken);
const computedInjectManyWithMeta = di.inject(computedInjectManyWithMetaInjectionToken);
const computedInjectMaybe = di.inject(computedInjectMaybeInjectionToken);

// --- v1 token without instantiation parameter -----------------------------

// Non-param v1 token: no trailing arg, yields IComputedValue<I[]>
expectType<IComputedValue<string[]>>(computedInjectMany(someInjectionToken));

// Non-param v1 token: yields IComputedValue<InjectionInstanceWithMeta<I>[]>
expectType<IComputedValue<InjectionInstanceWithMeta<string>[]>>(
  computedInjectManyWithMeta(someInjectionToken),
);

// Non-param v1 token: maybe yields IComputedValue<I | undefined>
expectType<IComputedValue<string | undefined>>(computedInjectMaybe(someInjectionToken));

// Extra param for a non-param token is a type error
expectError(computedInjectMaybe(someInjectionToken, "some-non-wanted-parameter"));

// --- v1 token with instantiation parameter --------------------------------

// Parametric v1 token: trailing arg must match the token's parameter type
expectType<IComputedValue<string[]>>(computedInjectMany(someInjectionTokenWithParameter, 42));
expectType<IComputedValue<InjectionInstanceWithMeta<string>[]>>(
  computedInjectManyWithMeta(someInjectionTokenWithParameter, 42),
);
expectType<IComputedValue<string | undefined>>(
  computedInjectMaybe(someInjectionTokenWithParameter, 42),
);

// Specific token via `.for()` behaves like its general form
expectType<IComputedValue<InjectionInstanceWithMeta<string>[]>>(
  computedInjectManyWithMeta(someInjectionTokenWithParameter.for("some-speciality"), 42),
);

// Wrong param type is a type error
expectError(computedInjectMany(someInjectionTokenWithParameter, "wrong"));
expectError(computedInjectManyWithMeta(someInjectionTokenWithParameter, "wrong"));
expectError(computedInjectMaybe(someInjectionTokenWithParameter, "wrong"));

// Missing a required param is a type error
expectError(computedInjectMany(someInjectionTokenWithParameter));
expectError(computedInjectManyWithMeta(someInjectionTokenWithParameter));
expectError(computedInjectMaybe(someInjectionTokenWithParameter));

// ===========================================================================
// SECTION 2
// Same instance-returning helpers with non-generic InjectionToken2.
// Variadic trailing params are inferred from Parameters<F>; the return type
// unwraps ReturnType<F>.
// ===========================================================================

// --- v2 non-parametric token ----------------------------------------------

expectType<IComputedValue<string[]>>(computedInjectMany(someToken2));
expectType<IComputedValue<InjectionInstanceWithMeta<string>[]>>(
  computedInjectManyWithMeta(someToken2),
);
expectType<IComputedValue<string | undefined>>(computedInjectMaybe(someMaybeToken2));

// --- v2 parametric token --------------------------------------------------

expectType<IComputedValue<number[]>>(computedInjectMany(someParamToken2, "some-key"));
expectType<IComputedValue<InjectionInstanceWithMeta<number>[]>>(
  computedInjectManyWithMeta(someParamToken2, "some-key"),
);
expectType<IComputedValue<number | undefined>>(
  computedInjectMaybe(someParamMaybeToken2, "some-key"),
);

// Wrong param type at the trailing arg is a type error
expectError(computedInjectMany(someParamToken2, 42));
expectError(computedInjectManyWithMeta(someParamToken2, 42));
expectError(computedInjectMaybe(someParamMaybeToken2, 42));

// Missing required param is a type error
expectError(computedInjectMany(someParamToken2));
expectError(computedInjectManyWithMeta(someParamToken2));
expectError(computedInjectMaybe(someParamMaybeToken2));

// ===========================================================================
// SECTION 3
// Instance-returning helpers with a GENERIC InjectionToken2 factory.
//
// Known TS limitation: the helper's signature pipes F through `Parameters<F>`
// / `ReturnType<F>`, which instantiates any generic in F to its constraint.
// For `F = <T>(value: T) => T`, that yields `[unknown]` / `unknown`.
//
// This is inherent to the utility-type transform; a caller who needs generic
// flow must go through `di.inject2(tokenItself)` and invoke the factory
// directly (see SECTION 7).
// ===========================================================================

// Trailing arg is accepted as `unknown` (the constraint of T)
expectType<IComputedValue<unknown[]>>(
  computedInjectMany(someGenericToken2, "any-literal"),
);
expectType<IComputedValue<InjectionInstanceWithMeta<unknown>[]>>(
  computedInjectManyWithMeta(someGenericToken2, 123),
);
expectType<IComputedValue<unknown | undefined>>(
  computedInjectMaybe(someGenericMaybeToken2, { anything: true }),
);

// Because the trailing arg is typed `unknown`, no literal type can be
// "wrong" — TS accepts any value. Missing the arg is still a type error.
expectError(computedInjectMany(someGenericToken2));
expectError(computedInjectManyWithMeta(someGenericToken2));
expectError(computedInjectMaybe(someGenericMaybeToken2));

// ===========================================================================
// SECTION 4
// Factory-shape helpers (computedInjectMany2 / WithMeta2 / Maybe2) with v1
// tokens. These take `(token)` and RETURN a factory whose signature mirrors
// the token's parameter shape. Invoking the factory returns the unwrapped
// instance array / meta-wrapped array / maybe-instance — no `.get()` at the
// call site; observation still flows via the enclosing reactive context.
// Same relationship as `di.inject` vs `di.inject2`.
// ===========================================================================

const computedInjectMany2 = di.inject2(computedInjectMany2InjectionToken);
const computedInjectManyWithMeta2 = di.inject2(computedInjectManyWithMeta2InjectionToken);
const computedInjectMaybe2 = di.inject2(computedInjectMaybe2InjectionToken);

// --- v1 token without instantiation parameter -----------------------------

// The returned factory is `(param_0: void) => ...` — a single void-typed
// parameter that is assignable from `undefined` / omitted at the call site.
expectType<(param_0: void) => string[]>(
  computedInjectMany2(someInjectionToken),
);
expectType<(param_0: void) => InjectionInstanceWithMeta<string>[]>(
  computedInjectManyWithMeta2(someInjectionToken),
);
expectType<(param_0: void) => string | undefined>(
  computedInjectMaybe2(someInjectionToken),
);

// --- v1 token with instantiation parameter --------------------------------

// The returned factory accepts the token's param type
expectType<(param: number) => string[]>(
  computedInjectMany2(someInjectionTokenWithParameter),
);
expectType<(param: number) => InjectionInstanceWithMeta<string>[]>(
  computedInjectManyWithMeta2(someInjectionTokenWithParameter),
);
expectType<(param: number) => string | undefined>(
  computedInjectMaybe2(someInjectionTokenWithParameter),
);

// Wrong arg type at factory invocation is a type error
expectError(computedInjectMany2(someInjectionTokenWithParameter)("wrong"));
expectError(computedInjectManyWithMeta2(someInjectionTokenWithParameter)("wrong"));
expectError(computedInjectMaybe2(someInjectionTokenWithParameter)("wrong"));

// ===========================================================================
// SECTION 5
// Factory-shape helpers with non-generic InjectionToken2.
//
// computedInjectMany2 returns the token's ManyFactory (MF) — the sibling
// generic on InjectionToken2<{ singleFactory: F; manyFactory: MF }>. For non-generic tokens MF is auto-
// derived as `(...Parameters<F>) => ReturnType<F>[]`, so the observable
// shape matches that derivation.
//
// WithMeta2 has no meta-shaped factory on the token and synthesizes its
// shape: parameters from F, element type from the many-factory. Maybe2
// returns the token's maybe-factory verbatim.
// ===========================================================================

// --- v2 non-parametric token ----------------------------------------------

expectType<() => string[]>(computedInjectMany2(someToken2));
expectType<() => InjectionInstanceWithMeta<string>[]>(
  computedInjectManyWithMeta2(someToken2),
);
expectType<() => string | undefined>(computedInjectMaybe2(someMaybeToken2));

// --- v2 parametric token --------------------------------------------------

expectType<(key: string) => number[]>(
  computedInjectMany2(someParamToken2),
);
expectType<(key: string) => InjectionInstanceWithMeta<number>[]>(
  computedInjectManyWithMeta2(someParamToken2),
);
expectType<(key: string) => number | undefined>(
  computedInjectMaybe2(someParamMaybeToken2),
);

// Wrong arg type at factory invocation is a type error
expectError(computedInjectMany2(someParamToken2)(42));
expectError(computedInjectManyWithMeta2(someParamToken2)(42));
expectError(computedInjectMaybe2(someParamMaybeToken2)(42));

// ===========================================================================
// SECTION 6
// Factory-shape helpers with a GENERIC InjectionToken2 factory.
//
// computedInjectMany2 uses the token's ManyFactory (MF) generic — when MF is
// declared generic, the returned callable IS that generic function and `<T>`
// is decided at each invocation. WithMeta2 / Maybe2 still collapse to the
// constraint (`unknown`) because they have no ManyFactory analog.
// ===========================================================================

// --- computedInjectMany2: generic <T> preserved via ManyFactory -----------

// The key assertion: a generic ManyFactory stays generic end-to-end, so the
// inferred T at the call site flows straight through to the returned T[].
expectType<boolean[]>(computedInjectMany2(someGenericToken2)(false));
expectType<string[]>(computedInjectMany2(someGenericToken2)("hi"));
expectType<number[]>(computedInjectMany2(someGenericToken2)(42));

type WrapFactory = <T>(value: T) => { wrapped: T };
type WrapManyFactory = <T>(value: T) => { wrapped: T }[];
const wrapToken2 = getInjectionToken2<{
  singleFactory: WrapFactory;
  manyFactory: WrapManyFactory;
  singleMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<{ wrapped: T }>;
  manyMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<{ wrapped: T }>[];
}>({
  cardinality: 'zero-or-many', id: "wrap-2" })();

const wrapMany = computedInjectMany2(wrapToken2);
expectType<WrapManyFactory>(wrapMany);

// Generic decided per-call — NOT collapsed to unknown
expectType<{ wrapped: string }[]>(wrapMany("str" as string));
expectType<{ wrapped: number }[]>(wrapMany(42 as number));
expectType<{ wrapped: "lit" }[]>(wrapMany("lit"));

// Non-generic tuple token — the user's motivating example:
// `instances` types as `[string, string][]` matching both params being strings
const tupleToken2 = getInjectionToken2<{ singleFactory: (a: string, b: string) => [string, string] }>({
  cardinality: 'zero-or-many',
  id: "tuple-2",
})();
expectType<(a: string, b: string) => [string, string][]>(
  computedInjectMany2(tupleToken2),
);
expectError(computedInjectMany2(tupleToken2)("x", 123));

// --- WithMeta2: the mandated explicit slot survives -------------------------

// A generic singleFactory bag must spell its meta slots (their derived
// defaults would collapse the generic), so the with-meta many-template of a
// generic token is always the declared shape, generics intact.
expectType<<T>(value: T) => InjectionInstanceWithMeta<T>[]>(
  computedInjectManyWithMeta2(someGenericToken2),
);

// --- Maybe2: the generic survives ----------------------------------------

// A 'zero-or-one' token carries its own maybe-factory, which is returned
// verbatim — so `T` is still decided at invocation time.
expectType<<T>(value: T) => T | undefined>(
  computedInjectMaybe2(someGenericMaybeToken2),
);

const maybeGeneric = computedInjectMaybe2(someGenericMaybeToken2);
expectType<string | undefined>(maybeGeneric("some-string" as string));
expectType<42 | undefined>(maybeGeneric(42));

// ===========================================================================
// SECTION 7
// di.inject2 directly on the 2-variant injection tokens.
//
// Because computedInjectMany2InjectionToken is itself an InjectionToken2<{ singleFactory: F }>,
// di.inject2 returns the function type F verbatim — overloads are preserved
// (in contrast to `di.inject2` on a v1 token, which produces a synthesized
// `(...p: Parameters<F>) => ReturnType<F>` wrapper that would flatten them).
//
// This is why these helpers are declared via getInjectable2/getInjectionToken2.
// ===========================================================================

// The returned function retains its multi-overload shape: v1 vs v2 tokens
// are distinguished at call site.
expectType<string[]>(computedInjectMany2(someInjectionToken)());
expectType<string[]>(computedInjectMany2(someToken2)());
expectType<number[]>(computedInjectMany2(someParamToken2)("x"));

// Note on `di.inject(X, token)(...args)` sugar: it runs correctly but cannot
// carry generics. `di.inject` routes through InjectInjectable2, which reads
// Parameters<F> / ReturnType<F> off ComputedInjectMany2's v2 overload — a
// generic signature whose `MF` widens to `any` under Parameters/ReturnType.
// For generic preservation use `di.inject2(X)(token)(...args)`, which returns
// ComputedInjectMany2 verbatim and lets overload resolution run at call site.

// ===========================================================================
// SECTION 8
// v2 tokens with a CUSTOM multi-factory — MF narrower than the auto-derived
// ManyFactory<F>. Every helper types its result from the token's MF, not
// from ReturnType<F>.
// ===========================================================================

const customMFToken2 = getInjectionToken2<{ singleFactory: () => unknown; manyFactory: () => number[] }>({
  cardinality: 'zero-or-many',
  id: "custom-mf-token2",
})();

const customMFParamToken2 = getInjectionToken2<{ singleFactory: (id: string) => unknown; manyFactory: (id: string) => number[] }>({
  cardinality: 'zero-or-many',
  id: "custom-mf-param-token2",
})();

const customMFMaybeToken2 = getInjectionToken2<{ singleFactory: () => unknown; maybeFactory: () => number | undefined }>({
  cardinality: 'zero-or-one',
  id: "custom-mf-maybe-token2",
})();

// --- instance-returning helpers --------------------------------------------

expectType<IComputedValue<number[]>>(computedInjectMany(customMFToken2));
expectType<IComputedValue<InjectionInstanceWithMeta<number>[]>>(
  computedInjectManyWithMeta(customMFToken2),
);
expectType<IComputedValue<number | undefined>>(
  computedInjectMaybe(customMFMaybeToken2),
);

// the trailing param is still typed by the token's template
expectType<IComputedValue<number[]>>(
  computedInjectMany(customMFParamToken2, "some-id"),
);
expectError(computedInjectMany(customMFParamToken2, 42));
expectError(computedInjectMany(customMFParamToken2));

// --- factory-shape helpers --------------------------------------------------

expectType<() => number[]>(computedInjectMany2(customMFToken2));
expectType<() => InjectionInstanceWithMeta<number>[]>(
  computedInjectManyWithMeta2(customMFToken2),
);
expectType<(id: string) => InjectionInstanceWithMeta<number>[]>(
  computedInjectManyWithMeta2(customMFParamToken2),
);
expectType<() => number | undefined>(
  computedInjectMaybe2(customMFMaybeToken2),
);

// --- explicit with-meta slot: the generic survives WithMeta2 ----------------

// The creator stamps the slots straight from the bag.
const genericMetaToken2 = getInjectionToken2<{
  singleFactory: <T>(value: T) => T;
  manyFactory: <T>(value: T) => T[];
  singleMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>;
  manyMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>[];
}>({
  cardinality: 'zero-or-many',
  id: "generic-meta-token2",
})();

expectType<<T>(value: T) => InjectionInstanceWithMeta<T>[]>(
  computedInjectManyWithMeta2(genericMetaToken2),
);
expectType<InjectionInstanceWithMeta<string>[]>(
  computedInjectManyWithMeta2(genericMetaToken2)("some-string" as string),
);
expectType<InjectionInstanceWithMeta<number>[]>(
  computedInjectManyWithMeta2(genericMetaToken2)(42 as number),
);

// ===========================================================================
// SECTION 9
// computedInjectMaybeWithMeta / computedInjectMaybeWithMeta2 — the maybe
// flavor of the with-meta helpers: the single meta-wrapped instance, or
// undefined.
// ===========================================================================

const computedInjectMaybeWithMeta = di.inject(
  computedInjectMaybeWithMetaInjectionToken,
);
const computedInjectMaybeWithMeta2 = di.inject2(
  computedInjectMaybeWithMeta2InjectionToken,
);

// --- v1 tokens ---------------------------------------------------------------

expectType<IComputedValue<InjectionInstanceWithMeta<string> | undefined>>(
  computedInjectMaybeWithMeta(someInjectionToken),
);
expectType<IComputedValue<InjectionInstanceWithMeta<string> | undefined>>(
  computedInjectMaybeWithMeta(someInjectionTokenWithParameter, 42),
);
expectError(computedInjectMaybeWithMeta(someInjectionTokenWithParameter, "wrong"));

expectType<(param_0: void) => InjectionInstanceWithMeta<string> | undefined>(
  computedInjectMaybeWithMeta2(someInjectionToken),
);
expectType<(param: number) => InjectionInstanceWithMeta<string> | undefined>(
  computedInjectMaybeWithMeta2(someInjectionTokenWithParameter),
);
expectError(computedInjectMaybeWithMeta2(someInjectionTokenWithParameter)("wrong"));

// --- v2 tokens: only 'zero-or-one' is accepted --------------------------------

expectType<IComputedValue<InjectionInstanceWithMeta<string> | undefined>>(
  computedInjectMaybeWithMeta(someMaybeToken2),
);
expectType<IComputedValue<InjectionInstanceWithMeta<number> | undefined>>(
  computedInjectMaybeWithMeta(someParamMaybeToken2, "some-key"),
);
expectError(computedInjectMaybeWithMeta(someParamMaybeToken2, 42));
expectError(computedInjectMaybeWithMeta(someParamMaybeToken2));
expectError(computedInjectMaybeWithMeta(someToken2));

expectType<() => InjectionInstanceWithMeta<string> | undefined>(
  computedInjectMaybeWithMeta2(someMaybeToken2),
);
expectType<(key: string) => InjectionInstanceWithMeta<number> | undefined>(
  computedInjectMaybeWithMeta2(someParamMaybeToken2),
);
expectError(computedInjectMaybeWithMeta2(someParamMaybeToken2)(42));
expectError(computedInjectMaybeWithMeta2(someToken2));

// --- a custom maybe-factory narrows the meta-wrapped result -------------------

expectType<IComputedValue<InjectionInstanceWithMeta<number> | undefined>>(
  computedInjectMaybeWithMeta(customMFMaybeToken2),
);
expectType<() => InjectionInstanceWithMeta<number> | undefined>(
  computedInjectMaybeWithMeta2(customMFMaybeToken2),
);

// --- generic: the mandated explicit maybe-shaped slot survives ---------------

expectType<<T>(value: T) => InjectionInstanceWithMeta<T> | undefined>(
  computedInjectMaybeWithMeta2(someGenericMaybeToken2),
);

const genericMetaMaybeToken2 = getInjectionToken2<{
  singleFactory: <T>(value: T) => T;
  maybeFactory: <T>(value: T) => T | undefined;
  singleMetaFactory: (value: unknown) => InjectionInstanceWithMeta<unknown>;
  maybeMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T> | undefined;
}>({
  cardinality: 'zero-or-one',
  id: "generic-meta-maybe-token2",
})();

expectType<<T>(value: T) => InjectionInstanceWithMeta<T> | undefined>(
  computedInjectMaybeWithMeta2(genericMetaMaybeToken2),
);
expectType<InjectionInstanceWithMeta<number> | undefined>(
  computedInjectMaybeWithMeta2(genericMetaMaybeToken2)(42 as number),
);

// ---------------------------------------------------------------------------
// Named-slots-bag tokens flow through every computedInject* variant: the bag
// forms resolve to the same structural token types, so the machinery here
// needs no adaptation — asserted against a plain bag token per maybe/many
// cardinality and a maximal generic bag token whose slots must come back
// verbatim.
// ---------------------------------------------------------------------------

const someProbeBagManyToken = getInjectionToken2<{
  singleFactory: (key: string) => number;
}>({
  cardinality: 'zero-or-many',
  id: 'some-probe-bag-many-token',
})();

const someProbeBagMaybeToken = getInjectionToken2<{
  singleFactory: (key: string) => number;
}>({
  cardinality: 'zero-or-one',
  id: 'some-probe-bag-maybe-token',
})();

const someProbeMaximalBagToken = getInjectionToken2<{
  singleFactory: <T>(value: T) => T;
  manyFactory: <T>(value: T) => T[];
  singleMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>;
  manyMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>[];
}>({
  cardinality: 'zero-or-many',
  id: 'some-probe-maximal-bag-token',
})();

const probeComputedInjectMany = di.inject(computedInjectManyInjectionToken);
const probeComputedInjectManyWithMeta = di.inject(
  computedInjectManyWithMetaInjectionToken,
);
const probeComputedInjectMaybe = di.inject(computedInjectMaybeInjectionToken);
const probeComputedInjectMaybeWithMeta = di.inject(
  computedInjectMaybeWithMetaInjectionToken,
);

expectType<IComputedValue<number[]>>(
  probeComputedInjectMany(someProbeBagManyToken, 'some-key'),
);
expectType<IComputedValue<InjectionInstanceWithMeta<number>[]>>(
  probeComputedInjectManyWithMeta(someProbeBagManyToken, 'some-key'),
);
expectType<IComputedValue<number | undefined>>(
  probeComputedInjectMaybe(someProbeBagMaybeToken, 'some-key'),
);
expectType<IComputedValue<InjectionInstanceWithMeta<number> | undefined>>(
  probeComputedInjectMaybeWithMeta(someProbeBagMaybeToken, 'some-key'),
);

// wrong cardinality still rejected
expectError(probeComputedInjectMany(someProbeBagMaybeToken, 'some-key'));
expectError(probeComputedInjectMaybe(someProbeBagManyToken, 'some-key'));

// factory-shape variants: generic slots survive verbatim
const probeComputedInjectMany2 = di.inject2(computedInjectMany2InjectionToken);
const probeComputedInjectManyWithMeta2 = di.inject2(
  computedInjectManyWithMeta2InjectionToken,
);

expectType<<T>(value: T) => T[]>(
  probeComputedInjectMany2(someProbeMaximalBagToken),
);
expectType<string[]>(
  probeComputedInjectMany2(someProbeMaximalBagToken)('some-string' as string),
);
expectType<<T>(value: T) => InjectionInstanceWithMeta<T>[]>(
  probeComputedInjectManyWithMeta2(someProbeMaximalBagToken),
);
expectType<InjectionInstanceWithMeta<number>[]>(
  probeComputedInjectManyWithMeta2(someProbeMaximalBagToken)(42 as number),
);

// ---------------------------------------------------------------------------
// Reactive injects for tokens bound to scope: through the di of the party
// ---------------------------------------------------------------------------

import { getInjectable2, getTypedSpecifier, type TypedSpecifierType, type TypedSpecifierWithType } from "@ogre-tools/injectable";

const someManyTokenOfPromisesBoundToScope = getInjectionToken2<{ singleFactory: (some: number) => Promise<string> }>({
  id: "some-many-token-of-promises-bound-to-scope",
  cardinality: "zero-or-many",
  boundToScope: true,
})();

const someManyTokenBoundToScope = getInjectionToken2<{ singleFactory: (some: number) => string }>({
  id: "some-many-token-bound-to-scope",
  cardinality: "zero-or-many",
  boundToScope: true,
})();

const someMaybeTokenBoundToScope = getInjectionToken2<{ singleFactory: () => string }>({
  id: "some-maybe-token-bound-to-scope",
  cardinality: "zero-or-one",
  boundToScope: true,
})();

// Of a shape of its own: types tell tokens apart by shape alone, and the
// container by identity.
const someUndeclaredTokenBoundToScope = getInjectionToken2<{ singleFactory: () => { some: "shape" } }>({
  id: "some-undeclared-token-bound-to-scope",
  cardinality: "zero-or-many",
  boundToScope: true,
})();

getInjectable2({
  id: "some-injectable-of-tokens-bound-to-scope",
  consumptions: [someManyTokenBoundToScope, someMaybeTokenBoundToScope, someManyTokenOfPromisesBoundToScope],

  instantiate: (di) => {
    expectType<(some: number) => string[]>(di.computedInjectMany(someManyTokenBoundToScope));

    expectType<(some: number) => InjectionInstanceWithMeta<string>[]>(
      di.computedInjectManyWithMeta(someManyTokenBoundToScope),
    );

    expectType<() => string | undefined>(di.computedInjectMaybe(someMaybeTokenBoundToScope));

    expectType<() => InjectionInstanceWithMeta<string> | undefined>(
      di.computedInjectMaybeWithMeta(someMaybeTokenBoundToScope),
    );

    // The settled kind gives what a promise resolves with.
    expectType<(some: number) => string[]>(di.computedInjectManySettled(someManyTokenOfPromisesBoundToScope));

    expectType<(some: number) => InjectionInstanceWithMeta<string>[]>(
      di.computedInjectManySettledWithMeta(someManyTokenOfPromisesBoundToScope),
    );

    expectError(di.computedInjectManySettled(someMaybeTokenBoundToScope));

    // A token that was not declared as a consumption is refused.
    expectError(di.computedInjectMany(someUndeclaredTokenBoundToScope));

    // Each helper takes a token of its own cardinality.
    expectError(di.computedInjectMany(someMaybeTokenBoundToScope));
    expectError(di.computedInjectMaybe(someManyTokenBoundToScope));

    return () => undefined;
  },
});

// The container's own di has the members too, and injects anything.
const someRootDi = createContainer("some-container");

expectType<(some: number) => string[]>(someRootDi.computedInjectMany(someManyTokenBoundToScope));
expectType<() => string | undefined>(someRootDi.computedInjectMaybe(someMaybeTokenBoundToScope));
expectError(someRootDi.computedInjectMaybe(someManyTokenBoundToScope));

// The with-meta and settled members are there in the container's own di as well.
expectType<(some: number) => InjectionInstanceWithMeta<string>[]>(
  someRootDi.computedInjectManyWithMeta(someManyTokenBoundToScope),
);

expectType<() => InjectionInstanceWithMeta<string> | undefined>(
  someRootDi.computedInjectMaybeWithMeta(someMaybeTokenBoundToScope),
);

expectType<(some: number) => string[]>(
  someRootDi.computedInjectManySettled(someManyTokenOfPromisesBoundToScope),
);

expectType<(some: number) => InjectionInstanceWithMeta<string>[]>(
  someRootDi.computedInjectManySettledWithMeta(someManyTokenOfPromisesBoundToScope),
);

expectError(someRootDi.computedInjectManySettled(someMaybeTokenBoundToScope));

// The di of a v1 injectable gets no members of mixins.
import { getInjectable } from "@ogre-tools/injectable";

getInjectable({
  id: "some-v1-injectable-of-tokens-bound-to-scope",

  instantiate: (di) => {
    expectError(di.computedInjectMany(someManyTokenBoundToScope));
    expectError(di.computedInjectMaybe(someMaybeTokenBoundToScope));
    expectError(di.computedInjectManySettled(someManyTokenOfPromisesBoundToScope));

    return "irrelevant";
  },
});

// ---------------------------------------------------------------------------
// The members of the di, with tokens of generic and otherwise involved shapes
// ---------------------------------------------------------------------------

const someGenericTokenOfPromises2 = getInjectionToken2<{
  singleFactory: <T>(value: T) => Promise<T>;
  manyFactory: <T>(value: T) => Promise<T>[];
  singleMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<Promise<T>>;
  manyMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<Promise<T>>[];
}>({
  cardinality: "zero-or-many",
  id: "some-generic-token-of-promises-2",
})();

const someAbstractToken2 = getInjectionToken2<{ singleFactory: (some: number) => unknown }>({
  id: "some-abstract-token-2",
  cardinality: "zero-or-many",
})(<S extends TypedSpecifierWithType<"someTypeOfInstance">>(specifier: S) =>
  getInjectionToken2<{ singleFactory: (some: number) => TypedSpecifierType<"someTypeOfInstance", S> }>({
    id: specifier,
    speciality: specifier,
    cardinality: "zero-or-many",
  })(),
);

const someBooleanSpecifier = getTypedSpecifier<{ someTypeOfInstance: boolean }>()("some-boolean-specifier");

getInjectable2({
  id: "some-injectable-of-involved-tokens",

  consumptions: [
    someGenericToken2,
    someGenericMaybeToken2,
    wrapToken2,
    tupleToken2,
    someManyTokenBoundToScope,
    someGenericTokenOfPromises2,
    someAbstractToken2,
  ],

  instantiate: (di) => {
    // A generic many-factory stays generic: T is decided at each call.
    const getMany = di.computedInjectMany(someGenericToken2);

    expectType<<T>(value: T) => T[]>(getMany);
    expectType<boolean[]>(getMany(false));
    expectType<string[]>(getMany("some-string" as string));

    const getWrapped = di.computedInjectMany(wrapToken2);

    expectType<WrapManyFactory>(getWrapped);
    expectType<{ wrapped: "some-literal" }[]>(getWrapped("some-literal"));

    // Several parameters.
    expectType<(a: string, b: string) => [string, string][]>(di.computedInjectMany(tupleToken2));
    expectError(di.computedInjectMany(tupleToken2)("some-string", 42));

    // A generic maybe-factory stays generic.
    const getMaybe = di.computedInjectMaybe(someGenericMaybeToken2);

    expectType<<T>(value: T) => T | undefined>(getMaybe);
    expectType<42 | undefined>(getMaybe(42));

    // The with-meta kinds give the declared generic shapes.
    expectType<<T>(value: T) => InjectionInstanceWithMeta<T>[]>(
      di.computedInjectManyWithMeta(someGenericToken2),
    );

    expectType<<T>(value: T) => InjectionInstanceWithMeta<T> | undefined>(
      di.computedInjectMaybeWithMeta(someGenericMaybeToken2),
    );

    // An abstract token gives the contributions of all its specific ones,
    // and a specific one, made of a typed specifier, gives those of its own type.
    expectType<(some: number) => unknown[]>(di.computedInjectMany(someAbstractToken2));

    expectType<(some: number) => boolean[]>(
      di.computedInjectMany(someAbstractToken2.for(someBooleanSpecifier)),
    );

    // The settled kind has no shape declared in the token to give as it is,
    // so its shape is derived from the factory of one, and a generic there
    // widens to its constraint.
    expectType<(value: unknown) => unknown[]>(di.computedInjectManySettled(someGenericTokenOfPromises2));

    return () => undefined;
  },
});

// The same holds for the container's own di.
expectType<<T>(value: T) => T[]>(someRootDi.computedInjectMany(someGenericToken2));
expectType<WrapManyFactory>(someRootDi.computedInjectMany(wrapToken2));
expectType<<T>(value: T) => T | undefined>(someRootDi.computedInjectMaybe(someGenericMaybeToken2));

expectType<<T>(value: T) => InjectionInstanceWithMeta<T>[]>(
  someRootDi.computedInjectManyWithMeta(someGenericToken2),
);

// A specific token declares its cardinality: one made with none, which is
// deprecated, is refused by the members, as by every way to inject.
const someFamilyOfUndeclared2 = getInjectionToken2<{ singleFactory: (some: number) => string }>({
  id: "some-family-of-undeclared-2",
  cardinality: "zero-or-many",
})((specifier: string) =>
  getInjectionToken2<{ singleFactory: (some: number) => string }>({ id: specifier, speciality: specifier })(),
);

getInjectable2({
  id: "some-injectable-of-undeclared-specific-tokens",
  consumptions: [someFamilyOfUndeclared2],

  instantiate: (di) => {
    expectType<(some: number) => string[]>(di.computedInjectMany(someFamilyOfUndeclared2));

    expectError(di.computedInjectMany(someFamilyOfUndeclared2.for("some-specifier")));
    expectError(di.computedInjectMaybe(someFamilyOfUndeclared2.for("some-specifier")));
    expectError(di.computedInjectManySettled(someFamilyOfUndeclared2.for("some-specifier")));

    return () => undefined;
  },
});
