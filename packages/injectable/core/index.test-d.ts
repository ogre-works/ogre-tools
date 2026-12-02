import { expectAssignable, expectError, expectNotType, expectType } from 'tsd';
import {
  createContainer,
  deregistrationCallbackToken,
  DiContainer,
  DiContainerForInjection,
  getInjectable,
  getInjectableBunch,
  getInjectionToken,
  getKeyedSingletonCompositeKey,
  injectionTokenTag,
  getSpecificInjectionToken,
  getTypedSpecifier,
  instancePurgeCallbackToken,
  Lifecycle,
  Injectable,
  InjectableBunch,
  injectionDecoratorToken,
  InjectionToken,
  Instantiate,
  instantiationDecoratorToken,
  isInjectable,
  isInjectableBunch,
  isInjectionToken,
  lifecycleEnum,
  SpecificInject,
  SpecificInjectionToken,
  InjectionInstanceWithMeta,
  TypedSpecifier,
  TypedSpecifierType,
  TypedSpecifierWithType,
} from '.';

const di = createContainer('some-container');

type GetNumber = () => number;
const someGetNumberInjectionToken = getInjectionToken<GetNumber>({
  id: 'some-get-number-token',
});

const foo: unknown = 'number';

if (isInjectable(foo)) {
  expectType<Injectable<unknown, unknown, unknown>>(foo);
}

if (isInjectionToken(foo)) {
  expectType<InjectionToken<unknown, unknown>>(foo);
}

if (isInjectableBunch(foo)) {
  expectType<InjectableBunch>(foo);
}

const x1: boolean = isInjectable(foo);
const x2: boolean = isInjectionToken(foo);

const someInjectableToBeDecorated = getInjectable({
  id: 'some-injectable-to-be-decorated',
  instantiate: () => () => 42,
});

const someParameterInjectableToBeDecorated = getInjectable({
  id: 'some-parameter-injectable-to-be-decorated',
  instantiate: (di, parameter: number) => `some-instance-${parameter}`,
  lifecycle: lifecycleEnum.transient,
});

expectType<Injectable<string, unknown, number>>(
  someParameterInjectableToBeDecorated,
);

type SomeKey<T, P> = TypedSpecifier<string, { value: T; param: P }>;

const somethingInjectionToken = getInjectionToken<
  unknown,
  unknown,
  <T, P>(id: SomeKey<T, P>) => SpecificInjectionToken<(item: T) => number, P>
>({
  id: 'something',
});

const injectableFor = <T, P>(id: SomeKey<T, P>, lifecycle: Lifecycle<P>) =>
  getInjectable({
    id: `something-for(${id})`,
    instantiate: (di, param) => {
      expectType<P>(param);

      return item => 10;
    },
    injectionToken: somethingInjectionToken.for(id),
    lifecycle,
  });

// given injectable with unspecified type for instantiation parameter, argument typing is OK
const someInjectableForTypingOfInstantiate = getInjectable({
  id: 'some-injectable',

  instantiate: (di, instantiationParameter) => {
    expectType<DiContainerForInjection>(di);
    expectType<void>(instantiationParameter);
  },

  lifecycle: lifecycleEnum.keyedSingleton({
    getInstanceKey: (di, instantiationParameter) => {
      expectType<DiContainer>(di);
      expectType<void>(instantiationParameter);
    },
  }),
});

const someInjectableWithMatchingInstantiationParameters = getInjectable({
  id: 'some-injectable',

  instantiate: (di, instantiationParameter) => {
    expectType<string>(instantiationParameter);
  },

  lifecycle: lifecycleEnum.keyedSingleton({
    getInstanceKey: (di, instantiationParameter: string) => {
      expectType<string>(instantiationParameter);
    },
  }),
});

// given injectable with mismatching types for instantiation parameter, typing is not OK
expectError(
  getInjectable({
    id: 'some-injectable',

    instantiate: (di, instantiationParameter: number) => {},

    lifecycle: lifecycleEnum.keyedSingleton({
      getInstanceKey: (di, instantiationParameter: string) =>
        instantiationParameter,
    }),
  }),
);

const someInjectableWithoutInstantiationParameter = getInjectable({
  id: 'some-injectable',
  instantiate: () => 'some string',
  lifecycle: lifecycleEnum.transient,
});

// given injectable without instantiation parameters, when injected without parameter, typing is OK
expectType<string>(di.inject(someInjectableWithoutInstantiationParameter));

// given injectable without instantiation parameters, when injected with parameter, typing is not OK
expectError(di.inject(someInjectableWithoutInstantiationParameter, 42));

const someInjectableWithInstantiationParameter = getInjectable({
  id: 'some-other-injectable',
  instantiate: (di, instantiationParameter: number) => instantiationParameter,
  lifecycle: lifecycleEnum.transient,
});

// given injectable with instantiation parameters, when injected with parameter, typing is OK
expectType<number>(di.inject(someInjectableWithInstantiationParameter, 42));

// given injectable with instantiation parameters, when injected without parameter, typing is not OK
expectError(di.inject(someInjectableWithInstantiationParameter));

// given injectable with instantiation parameters, when injected with parameter of wrong type, typing is not OK
expectError(
  di.inject(someInjectableWithInstantiationParameter, 'some-not-number'),
);

const someInjectionToken = getInjectionToken<{
  requiredProperty: string;
  optionalProperty?: number;
}>({
  id: 'some-injection-token',
});

// given injection token, when creating implementation with wrong interface, typing is not OK
expectError(
  getInjectable({
    id: 'some-injectable',
    instantiate: () => ({}),
    injectionToken: someInjectionToken,
  }),
);

// given injection token, when creating implementation with incomplete interface, typing is not OK
expectError(
  getInjectable({
    id: 'some-injectable',
    instantiate: () => ({ requiredProperty: 42 }),
    injectionToken: someInjectionToken,
  }),
);

// given injection token, when creating implementation with mandatory but no optional properties, typing is OK
expectNotType<any>(
  getInjectable({
    id: 'some-injectable',
    instantiate: () => ({ requiredProperty: 'some string' }),
    injectionToken: someInjectionToken,
  }),
);

// given injection token, when creating implementation with mandatory and optional properties, typing is OK
expectNotType<any>(
  getInjectable({
    id: 'some-injectable',

    instantiate: () => ({
      requiredProperty: 'some string',
      optionalProperty: 42,
    }),

    injectionToken: someInjectionToken,
  }),
);

const someTokenWithGeneralProperty = getInjectionToken<{
  someGeneralProperty: string;
}>({
  id: 'some-token-with-general-property',
});

const someInjectableWithAlsoSpecificProperty = getInjectable({
  id: 'some-injectable',

  instantiate: () => ({
    someGeneralProperty: 'some string',
    someSpecificProperty: 42,
  }),

  injectionToken: someTokenWithGeneralProperty,
});

// given injection token and implementation which is more specific than the token, when injected as injectable, typing is specific
expectType<{ someGeneralProperty: string; someSpecificProperty: number }>(
  di.inject(someInjectableWithAlsoSpecificProperty),
);

// given injection token and implementation which is more specific than the token, when injected using injection token, typing is not specific
expectType<{ someGeneralProperty: string }>(
  di.inject(someTokenWithGeneralProperty),
);

// given injection token and implementation which is more specific than the token, when injecting many, typing is not specific
expectType<{ someGeneralProperty: string }[]>(
  di.injectMany(someTokenWithGeneralProperty),
);

// given injecting many with meta, typing is OK
expectType<
  {
    instance: {
      requiredProperty: string;
      optionalProperty?: number;
    };

    meta: { id: string };
  }[]
>(di.injectManyWithMeta(someInjectionToken));

// given injecting with meta, typing is OK
expectType<{
  instance: {
    requiredProperty: string;
    optionalProperty?: number;
  };

  meta: { id: string };
}>(di.injectWithMeta(someInjectionToken));

const someOtherInjectionToken = getInjectionToken<{ someProperty: number }>({
  id: 'some-other-injection-token',
});

const someInjectableForOverrides = getInjectable({
  id: 'some-injectable',
  instantiate: () => ({ someProperty: 42 }),
  injectionToken: someOtherInjectionToken,
});

// given injectable, when overriding with matching instantiate, typing is OK
expectType<void>(
  di.override(someInjectableForOverrides, () => ({ someProperty: 84 })),
);

// given injectable, when overriding with not matching instantiate, typing is not OK
expectError(
  di.override(someInjectableForOverrides, () => ({
    someProperty: 'some-not-number',
  })),
);

// given injectable, when early-overriding with matching instantiate, typing is OK
expectType<void>(
  di.earlyOverride(someInjectableForOverrides, () => ({ someProperty: 84 })),
);

// given injectable, when early-overriding with not matching instantiate, typing is not OK
expectError(
  di.earlyOverride(someInjectableForOverrides, () => ({
    someProperty: 'some-not-number',
  })),
);

// given injectable, when overriding with a more specific matching instantiate, typing is OK
expectType<void>(
  di.override(someInjectableForOverrides, () => ({
    someProperty: 84,
    someSpecificProperty: 42,
  })),
);

// given injectable with injection token, when overriding with injection token, typing is OK
expectType<void>(
  di.override(someOtherInjectionToken, () => ({ someProperty: 84 })),
);

// given injectable with injection token, when overriding with injection token, but wrong type of override, typing is not OK
expectError(
  di.override(someOtherInjectionToken, () => ({
    someProperty: 'not a number',
  })),
);

// given token with instantiation parameter, when used to inject a factory, typing is ok
expectType<(instantiationParameter: string) => number>(
  di.injectFactory(
    getInjectionToken<number, string>({
      id: 'some-token',
    }),
  ),
);

// given injectable that is keyed singleton, when used to inject a factory, typing is ok
expectType<(instantiationParameter: string) => number>(
  di.injectFactory(
    getInjectable({
      id: 'some-injectable',
      instantiate: (di, key: string) => 42,

      lifecycle: lifecycleEnum.keyedSingleton({
        getInstanceKey: (di, key: string) => key,
      }),
    }),
  ),
);

// given injectable that is transient, when used to inject a factory, typing is ok
expectType<(instantiationParameter: { some: string }) => number>(
  di.injectFactory(
    getInjectable({
      id: 'some-injectable',
      instantiate: (di, instantiationParameter: { some: string }) => 42,

      lifecycle: lifecycleEnum.transient,
    }),
  ),
);

// given injectable that creates a factory as part of instantiate, typing is ok
getInjectable({
  id: 'some-injectable',
  instantiate: di => {
    const factory = di.injectFactory(
      getInjectionToken<number, string>({
        id: 'some-token',
      }),
    );

    expectType<(instantiationParameter: string) => number>(factory);
  },
});

// given injectable that is singleton, when used to inject a factory, typing is ok
expectType<() => string>(
  di.injectFactory(
    getInjectable({
      id: 'some-injectable',
      instantiate: () => 'irrelevant',
    }),
  ),
);

// given token without instantiation parameter, when used to inject a factory, typing is ok
expectType<() => number>(
  di.injectFactory(
    getInjectionToken<number>({
      id: 'some-token',
    }),
  ),
);

// Overrides and unoverrides
const someStringInjectionToken = getInjectionToken<string>({
  id: 'irrelevant',
});

const someInjectable = getInjectable({
  id: 'some-injectable',
  instantiate: di => 'some-string',
  injectionToken: someStringInjectionToken,
});

// given injectable, when overridden using injectable, typing is ok.
di.override(someInjectable, () => 'some-other-string');

// given injectable, when overridden using injectionToken, typing is ok.
di.override(someStringInjectionToken, () => 'some-other-string');

// given injectable, when unoverridden using injectable, typing is ok.
di.unoverride(someInjectable);

// given injectable, when unoverridden using injectionToken, typing is ok.
di.unoverride(someStringInjectionToken);

// given keyed singleton with sourceNamespace as key, typing is ok
const someKeyedSingletonWithSourceNamespaceAsKey = getInjectable({
  id: 'some-keyed-singleton-with-source-namespace-as-key',

  instantiate: di => {
    expectType<string | undefined>(di.sourceNamespace);

    return di.sourceNamespace;
  },

  lifecycle: lifecycleEnum.keyedSingleton({
    getInstanceKey: di => {
      expectType<string | undefined>(di.sourceNamespace);

      return di.sourceNamespace;
    },
  }),
});

// given injectable, when unoverridden using injectionToken, typing is ok.
di.permitSideEffects(someInjectionToken);

// when purging all but overrides, typing is ok.
di.purgeAllButOverrides();

// given injectable bunch, typing is ok
const someInjectableBunch = getInjectableBunch({
  someInjectable: getInjectable({
    id: 'some-injectable',

    instantiate: (di: DiContainerForInjection, parameter: number) =>
      `some-instance-${parameter}`,

    lifecycle: lifecycleEnum.transient,
  }),
});

expectType<{ someInjectable: Injectable<string, unknown, number> }>(
  someInjectableBunch,
);

// given injectable bunch with unrelated, non-injectable properties, typing is ok and still contains all properties
const bunchContent = {
  someCompletelyUnrelatedProperty: 'irrelevant',
};

const someInjectableBunch2 = getInjectableBunch(bunchContent);

expectType<typeof bunchContent>(someInjectableBunch2);

expectType<{ keys: [1, 2, 3] }>(getKeyedSingletonCompositeKey(1, 2, 3));

// given injectable, typing for "alias has registrations" is ok
expectType<boolean>(di.hasRegistrations(someInjectable));

// given token, typing for "alias has registrations" is ok
expectType<boolean>(di.hasRegistrations(someInjectionToken));

// given injectable, typing for "number of registrations for alias" is ok
expectType<number>(di.getNumberOfRegistrations(someInjectable));

// given token, typing for "number of registrations for alias" is ok
expectType<number>(di.getNumberOfRegistrations(someInjectionToken));

// given injectable, typing for "alias registered in local scope" is ok
expectType<boolean>(di.registeredInLocalScope(someInjectable));

// given token, typing for "alias registered in local scope" is ok
expectType<boolean>(di.registeredInLocalScope(someInjectionToken));

// given injectable, typing for "alias registered in local scope subtree" is ok
expectType<boolean>(di.registeredInLocalScopeSubtree(someInjectable));

// given token, typing for "alias registered in local scope subtree" is ok
expectType<boolean>(di.registeredInLocalScopeSubtree(someInjectionToken));

// given general injection token without generics, and a more specific token created by it, typing is ok
const someGeneralInjectionTokenWithoutGenerics = getInjectionToken<number>({
  id: 'some-general-token-without-generics',
});

expectAssignable<{
  id: string;
  for: (id: string) => SpecificInjectionToken<number>;
}>(someGeneralInjectionTokenWithoutGenerics);

const someSpecificInjectionTokenWithoutGenerics =
  someGeneralInjectionTokenWithoutGenerics.for('some-specific-token');

expectAssignable<{
  id: string;
  for: (id: string) => SpecificInjectionToken<number>;
}>(someSpecificInjectionTokenWithoutGenerics);

// given general injection token with generics, and a more specific token created by it, typing is ok
const someGeneralInjectionTokenWithGenerics = getInjectionToken<
  { someProperty: unknown },
  void,
  <Speciality>(
    speciality: Speciality,
  ) => SpecificInjectionToken<{ someProperty: Speciality }>
>({
  id: 'some-general-token',

  specificInjectionTokenFactory: <Speciality>(speciality: Speciality) =>
    getSpecificInjectionToken<{ someProperty: Speciality }>({
      id: 'some-specific-token',
      speciality,
    }),
});

expectType<
  InjectionToken<
    { someProperty: unknown },
    void,
    <Speciality>(
      speciality: Speciality,
    ) => SpecificInjectionToken<{ someProperty: Speciality }>
  >
>(someGeneralInjectionTokenWithGenerics);

const someSpecificInjectionToken = someGeneralInjectionTokenWithGenerics.for(
  'some-specific-token-as-string',
);

expectType<SpecificInjectionToken<{ someProperty: string }>>(
  someSpecificInjectionToken,
);

const someMoreSpecificInjectionToken = someSpecificInjectionToken.for(
  'some-more-specific-token-as-string',
);

expectType<SpecificInjectionToken<{ someProperty: string }>>(
  someMoreSpecificInjectionToken,
);

expectType<{ someProperty: string }>(
  di.inject(someGeneralInjectionTokenWithGenerics.for('some-string')),
);

expectType<{ someProperty: number }>(
  di.inject(someGeneralInjectionTokenWithGenerics.for(42)),
);

expectType<{ someProperty: number }>(
  di.inject(
    someGeneralInjectionTokenWithGenerics.for(42).for('some-deeper-speciality'),
  ),
);

// given general injection token with generics and instantiation parameter, and a more specific token created by it, typing is ok
const someGeneralInjectionTokenWithGenericsAndParameter = getInjectionToken<
  { someProperty: unknown },
  { someInstantiationParameter: unknown },
  <Speciality>(
    speciality: Speciality,
  ) => SpecificInjectionToken<
    { someProperty: Speciality },
    { someInstantiationParameter: Speciality }
  >
>({
  id: 'some-general-token',

  specificInjectionTokenFactory: <Speciality>(speciality: Speciality) =>
    getSpecificInjectionToken<
      { someProperty: Speciality },
      { someInstantiationParameter: Speciality }
    >({
      id: 'some-specific-token',
      speciality,
    }),
});

expectType<{ someProperty: number }>(
  di.inject(someGeneralInjectionTokenWithGenericsAndParameter.for(42), {
    someInstantiationParameter: 37,
  }),
);

expectType<{ someProperty: number }[]>(
  di.injectMany(someGeneralInjectionTokenWithGenericsAndParameter.for(42), {
    someInstantiationParameter: 37,
  }),
);

// given array of injectables and bunches, when registering, is ok
const someArrayOfInjectablesAndBunches = [someInjectable, someInjectableBunch];

expectType<void>(di.register(someInjectable));
expectType<void>(di.register(someInjectableBunch));
expectType<void>(di.register(someInjectable, someInjectableBunch));
expectType<void>(di.register(...someArrayOfInjectablesAndBunches));

// given array of injectables and bunches, when deregistering, is ok
expectType<void>(di.deregister(someInjectable));
expectType<void>(di.deregister(someInjectableBunch));
expectType<void>(di.deregister(someInjectable, someInjectableBunch));
expectType<void>(di.deregister(...someArrayOfInjectablesAndBunches));

const someInjectable1 = getInjectable({
  id: 'some-injectable',

  instantiate: di => {
    expectType<void>(di.register(someInjectable));
    expectType<void>(di.register(someInjectableBunch));
    expectType<void>(di.register(someInjectable, someInjectableBunch));
    expectType<void>(di.register(...someArrayOfInjectablesAndBunches));

    // given array of injectables and bunches, when deregistering, is ok
    expectType<void>(di.deregister(someInjectable));
    expectType<void>(di.deregister(someInjectableBunch));
    expectType<void>(di.deregister(someInjectable, someInjectableBunch));
    expectType<void>(di.deregister(...someArrayOfInjectablesAndBunches));
  },
});

// given general injection token and a typed specifier, typing is ok
const someGeneralTokenWithTypedSpecifier = getInjectionToken<
  // For general case, the arg is still unknown
  (arg: unknown) => boolean,
  void,
  <S extends TypedSpecifierWithType<'someTypeNameOfSpecifier'>>(
    specifier: S,
  ) => SpecificInjectionToken<
    (arg: TypedSpecifierType<'someTypeNameOfSpecifier', S>) => boolean
  >
>({
  id: 'some-general-token-with-typed-specifier',
});

const someTypedSpecifier = getTypedSpecifier<{
  someTypeNameOfSpecifier: string;
  someUnrelatedTypeName: boolean;
}>()('some-typed-specifier');

const actualTypedInstance = di.inject(
  someGeneralTokenWithTypedSpecifier.for(someTypedSpecifier),
);

expectType<(arg: string) => boolean>(actualTypedInstance);

// given injectable implementing general injection token with a typed specifier, typing is ok
getInjectable({
  id: 'some-injectable',

  instantiate: di => arg => {
    expectType<string>(arg);

    return true;
  },

  injectionToken: someGeneralTokenWithTypedSpecifier.for(someTypedSpecifier),
});

// given general injection token with a typed specifier, and a typed specifier for a non-matching type, typing is not ok
const someTypedSpecifierWithNonMatchingTypes = getTypedSpecifier<{
  someNonMatchingTypeNameOfSpecifier: string;
}>()('some-non-matching-typed-specifier');

expectError(
  someGeneralTokenWithTypedSpecifier.for(
    someTypedSpecifierWithNonMatchingTypes,
  ),
);

// given general injection token and with contradictory typed specifier, typing is not ok
expectError(
  getInjectionToken<
    unknown,
    void,
    <S extends TypedSpecifierWithType<'someTypeNameOfSpecifier'>>(
      specifier: S,
    ) => SpecificInjectionToken<
      (
        arg: TypedSpecifierType<'someContradictoryTypeNameOfSpecifier', S>,
      ) => boolean
    >
  >({
    id: 'some-general-token-with-contradictory-typed-specifier',
  }),
);

// given general injection token and with contradictory typed specifier for return type, typing is not ok
expectError(
  getInjectionToken<
    (arg: unknown) => boolean,
    void,
    <S extends TypedSpecifierWithType<'someTypeNameOfSpecifier'>>(
      specifier: S,
    ) => SpecificInjectionToken<
      (arg: TypedSpecifierType<'someTypeNameOfSpecifier', S>) => string
    >
  >({
    id: 'some-general-token-with-contradictory-typed-specifier-for-return-type',
  }),
);

// given general injection token and with typed specifier that is more specific, when injected, typing is ok
const tokenWithMoreSpecificInstance = getInjectionToken<
  (arg: unknown) => boolean | string,
  void,
  <S extends TypedSpecifierWithType<'someTypeNameOfSpecifier'>>(
    specifier: S,
  ) => SpecificInjectionToken<
    // Note: just string is more specific than boolean | string
    (arg: TypedSpecifierType<'someTypeNameOfSpecifier', S>) => string
  >
>({
  id: 'some-general-token-with-contradictory-typed-specifier-for-return-type',
});

const actualSpecificInstance = di.inject(
  tokenWithMoreSpecificInstance.for(someTypedSpecifier),
);

expectType<(arg: string) => string>(actualSpecificInstance);

// Todo: this is broken and needs to be fixed!
// Given general injection token with a typed specifier, when injected without specifier, typing is ok
// const minimalTokenWithSpecifics = getInjectionToken<
//   (arg: unknown) => boolean,
//   void,
//   (specifier: string) => SpecificInjectionToken<(arg: number) => boolean>
// >({
//   id: 'some-general-token-with-typed-specifier',
// });
//
// expectType<(arg: unknown) => boolean>(di.inject(minimalTokenWithSpecifics));

const someInjectableForHasRegistrations = getInjectable({
  id: 'irrelevant',

  instantiate: di => {
    // given injectable, typing for "alias has registrations" is ok
    expectType<boolean>(di.hasRegistrations(someInjectable));

    // given token, typing for "alias has registrations" is ok
    expectType<boolean>(di.hasRegistrations(someInjectionToken));
  },
});

const typedSpecifier = getTypedSpecifier<{ someSpeciality: 'some-type' }>()(
  'irrelevant',
);

// given typed specifier, TypedSpecifier is compatible with "extends" and type inference
expectAssignable<TypedSpecifier<string, { someSpeciality: 'some-type' }>>(
  typedSpecifier,
);

// given typed specifier, TypedSpecifierWithType is compatible with "extends" and type inference
expectAssignable<TypedSpecifierWithType<'someSpeciality', 'some-type'>>(
  typedSpecifier,
);

// given some factory that produces injectables with some generic lifecycle it works and typing is okay
const someInjectableFactory = <P>(id: string, lifecycle: Lifecycle<P>) =>
  getInjectable({
    id,
    instantiate: () => 10,
    lifecycle,
  });

// ======================================================================
// Injectable2 / InjectionToken2 type tests
// ======================================================================

import {
  getInjectable2,
  getInjectionToken2,
  SingleInjectionToken2,
  Consumption,
  ConsumptionDi,
  ValidationReport,
  UnverifiableConsumption,
  MaybeInjectionToken2,
  ManyInjectionToken2,
  NonEmptyManyInjectionToken2,
  Cardinality,
  MaybeResultFactory,
  NonEmptyManyFactory,
  Injectable2,
  InjectionToken2,
  InjectionToken2Base,
  SpecificInjectionToken2,
  DiContainerForInjection2,
  AnyConsumptionFactory,
} from '.';

// Shared default `.for(id)` factory, for tests that need a token with a
// real, working `.for()` — a token built with no factory at all now has no
// `.for` in its type, so tests that exercise `.for()` chaining must give one
// explicitly. Matches `getInjectionToken2`'s speciality-carrying overload's
// own leaf shape — no further `.for()` of its own.
const idBasedSpecificToken2 = <
  F extends (...args: any[]) => any,
  MF extends AnyConsumptionFactory<F>,
  C extends Cardinality,
>() =>
  null as any as (
    id: string,
  ) => InjectionToken2Base<F, MF, C> & { readonly __abstract?: never } & {
    speciality: any;
  };

// --- getInjectable2: non-parametric singleton ---

const nonParametricInjectable2 = getInjectable2({
  id: 'non-parametric',
  instantiate: () => () => 42 as number,
});

expectType<Injectable2<() => number>>(nonParametricInjectable2);

// public di.inject returns instance (factory called internally)
expectType<number>(di.inject(nonParametricInjectable2));

// --- getInjectable2: parametric keyed singleton ---

const parametricInjectable2 = getInjectable2({
  id: 'parametric',
  instantiate: () => (name: string, age: number) => ({ name, age }),
});

expectType<
  Injectable2<(name: string, age: number) => { name: string; age: number }>
>(parametricInjectable2);

// public di.inject with correct params returns instance
expectType<{ name: string; age: number }>(
  di.inject(parametricInjectable2, 'Alice', 30),
);

// wrong number of args is a type error
expectError(di.inject(parametricInjectable2, 'Alice'));
expectError(di.inject(parametricInjectable2));
expectError(di.inject(parametricInjectable2, 'Alice', 30, 'extra'));

// wrong arg type is a type error
expectError(di.inject(parametricInjectable2, 42, 30));

// --- getInjectable2: transient ---

const transientInjectable2 = getInjectable2({
  id: 'transient',
  instantiate: () => () => new Date(),
  transient: true,
});

expectType<Date>(di.inject(transientInjectable2));

// --- getInjectable2: instance is a function (wrapped in zero-arg factory) ---

const functionInstanceInjectable2 = getInjectable2({
  id: 'doubler',
  instantiate: () => () => (x: number) => x * 2,
});

expectType<(x: number) => number>(di.inject(functionInstanceInjectable2));

// --- InjectionToken2: non-parametric ---

// A token's cardinality decides which consumption API accepts it, so a token
// consumed both singly and as a group is two tokens.
const handlerToken2 = getInjectionToken2<{ singleFactory: () => string }>({
  id: 'handler',
  cardinality: 'one',
})();

const handlerManyToken2 = getInjectionToken2<{ singleFactory: () => string }>({
  id: 'handler-many',
  cardinality: 'zero-or-many',
})();

// The bare annotation means "a token of some cardinality", so a declared token
// is assignable to it but not identical to it.
expectAssignable<InjectionToken2<{ singleFactory: () => string }>>(handlerToken2);
expectAssignable<SingleInjectionToken2<() => string>>(handlerToken2);
expectAssignable<ManyInjectionToken2<() => string>>(handlerManyToken2);

// public di.inject returns instance
expectType<string>(di.inject(handlerToken2));

// public di.injectMany returns instance array
expectType<string[]>(di.injectMany(handlerManyToken2));

// each token is rejected by the other's consumption API
expectError(di.injectMany(handlerToken2));
expectError(di.inject(handlerManyToken2));

// --- InjectionToken2: parametric ---

const userServiceToken2 = getInjectionToken2<{ singleFactory: (userId: string) => { id: string } }>({
  id: 'user-service',
  cardinality: 'one',
})();

const userServiceManyToken2 = getInjectionToken2<{ singleFactory: (userId: string) => { id: string } }>({
  id: 'user-service-many',
  cardinality: 'zero-or-many',
})();

expectType<{ id: string }>(di.inject(userServiceToken2, 'user-123'));
expectType<{ id: string }[]>(di.injectMany(userServiceManyToken2, 'user-123'));

// wrong args are type errors
expectError(di.inject(userServiceToken2));
expectError(di.inject(userServiceToken2, 42));

// --- InjectionToken2: ManyFactory auto-derived for non-generic ---

// For non-generic, ManyFactory is auto-derived: (() => string) becomes (() => string[])
const autoManyToken = getInjectionToken2<{ singleFactory: (x: number) => string }>({
  cardinality: 'zero-or-many',
  id: 'auto-many',
})();

// --- InjectionToken2: explicit ManyFactory for generic ---

type WrapperFactory = <T>(value: T) => { wrapped: T };
type WrapperManyFactory = <T>(value: T) => { wrapped: T }[];

const wrapperToken2 = getInjectionToken2<{
  singleFactory: WrapperFactory;
  manyFactory: WrapperManyFactory;
  singleMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<{ wrapped: T }>;
  manyMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<{ wrapped: T }>[];
}>({
  cardinality: 'zero-or-many',
  id: 'wrapper',
})();

// --- InjectionToken2: ManyFactory constraint prevents disagreement ---

expectError(
  // number param doesn't match the singleFactory's string param
  getInjectionToken2<{
    singleFactory: (x: string) => number;
    manyFactory: (x: number) => number[];
  }>({
    id: 'bad-many',
    cardinality: 'zero-or-many',
  })(),
);

// --- InjectionToken2: implementing with getInjectable2 ---

const handlerImpl = getInjectable2({
  id: 'handler-impl',
  injectionToken: handlerToken2,
  instantiate: () => () => 'hello',
});

// --- getInjectable2: injectionToken accepts a narrower implementation ---

// Repro for the inference defect where TS used to reject a wider
// injectionToken against an inline factory literal of narrower shape. The
// implementation must keep its narrow F (so direct-injectable injection
// returns the narrow factory) while the token's wider contract is enforced.

interface BroadComponent {
  (): unknown;
}

interface NarrowComponent extends BroadComponent {
  readonly __narrow: 'narrow';
}

interface Item {
  Component: BroadComponent;
  orderNumber: number;
}

const itemToken2 = getInjectionToken2<{ singleFactory: () => Item }>({
  id: 'item',
  cardinality: 'one',
})();

declare const myNarrowComponent: NarrowComponent;

const myItemImpl = getInjectable2({
  id: 'my-item',
  injectionToken: itemToken2,
  instantiate: () => () => ({
    Component: myNarrowComponent,
    orderNumber: 50,
  }),
});

// Direct-injectable injection preserves the narrower factory return shape.
expectType<NarrowComponent>(di.inject2(myItemImpl)().Component);

// Token injection returns the wider contract.
expectType<BroadComponent>(di.inject2(itemToken2)().Component);

// A factory genuinely incompatible with the token is still a type error.
expectError(
  getInjectable2({
    id: 'wrong-shape',
    injectionToken: itemToken2,
    instantiate: () => () => ({ wrong: true }),
  }),
);


// --- consumptions: a declared family covers its nested descendants ---
const scopedFamilyToken = getInjectionToken2<{ singleFactory: () => string }>({
  id: 'scoped-family',
  cardinality: 'zero-or-many',
})((kind: string) =>
  getInjectionToken2<{ singleFactory: () => string }>({
    id: `scoped-family-${kind}`,
    speciality: kind,
    cardinality: 'zero-or-many',
  })((scopeIds: readonly string[]) =>
    getInjectionToken2<{ singleFactory: () => string }>({
      id: `scoped-family-${kind}-${scopeIds.join(':')}`,
      speciality: scopeIds.join(':'),
      cardinality: 'one',
    })(),
  ),
);

getInjectable2({
  id: 'consumes-a-nested-descendant',
  consumptions: [scopedFamilyToken],
  instantiate: (di) => {
    // Two levels below the declared token is still covered by the declaration.
    expectType<() => string>(di.inject(scopedFamilyToken.for('some-kind').for(di.scopeIds)));

    return () => 'irrelevant';
  },
});

// --- consumptions: declared tokens stay distinct, even when alike ---
// Typed with `any` for the host's id, the two root tokens below are assignable
// to each other. Were the declared consumptions reduced to a union, one would
// absorb the other, and the absorbed one's `.for()` descendants would no
// longer be injectable.
type SomeHostKind<THostId> = TypedSpecifier<string, { hostId: THostId }>;
type SomeHostId<H extends SomeHostKind<any>> = TypedSpecifierType<'hostId', H>;
type SomeAddress<THostId> = { id: string } & ([THostId] extends [void] ? unknown : { hostId: THostId });
type OpenSomething<THostId> = (opening: SomeAddress<THostId> & { input: string }) => void;
type FocusSomething<THostId> = (address: SomeAddress<THostId>) => void;

const openSomethingToken = getInjectionToken2<{
  singleFactory: () => OpenSomething<any>;
  manyFactory: ManyFactory<() => OpenSomething<any>>;
}>({
  id: 'open-something',
  cardinality: 'zero-or-many',
})(
  <H extends SomeHostKind<any>>(
    hostKind: H,
  ): SpecificInjectionToken2<{
    singleFactory: () => OpenSomething<SomeHostId<H>>;
    specificTokenFactory: undefined;
    cardinality: 'one';
  }> =>
    getInjectionToken2<{ singleFactory: () => OpenSomething<SomeHostId<H>> }>({
      id: `open-something-${hostKind}`,
      speciality: hostKind,
      cardinality: 'one',
    })(),
);

const focusSomethingToken = getInjectionToken2<{
  singleFactory: () => FocusSomething<any>;
  manyFactory: ManyFactory<() => FocusSomething<any>>;
}>({
  id: 'focus-something',
  cardinality: 'zero-or-many',
})(
  <H extends SomeHostKind<any>>(
    hostKind: H,
  ): SpecificInjectionToken2<{
    singleFactory: () => FocusSomething<SomeHostId<H>>;
    specificTokenFactory: undefined;
    cardinality: 'one';
  }> =>
    getInjectionToken2<{ singleFactory: () => FocusSomething<SomeHostId<H>> }>({
      id: `focus-something-${hostKind}`,
      speciality: hostKind,
      cardinality: 'one',
    })(),
);

const someHostKind = getTypedSpecifier<{ hostId: string }>()('some-host');

getInjectable2({
  id: 'consumes-two-alike-tokens',
  consumptions: [openSomethingToken, focusSomethingToken],
  instantiate: (di) => {
    expectType<() => OpenSomething<string>>(di.inject(openSomethingToken.for(someHostKind)));
    expectType<() => FocusSomething<string>>(di.inject(focusSomethingToken.for(someHostKind)));

    return () => 'irrelevant';
  },
});

// --- getInjectable2: injectionToken as a function of the registration scope ---
const scopedHandlerToken = getInjectionToken2<{
  singleFactory: () => (event: string) => void;
  manyFactory: ManyFactory<() => (event: string) => void>;
}>({
  id: 'scoped-handler',
  cardinality: 'zero-or-many',
})((scopeId: string) =>
  getInjectionToken2<{ singleFactory: () => (event: string) => void }>({
    id: `scoped-handler-${scopeId}`,
    speciality: scopeId,
    cardinality: 'one',
  })(),
);

const scopedHandlerImpl = getInjectable2({
  id: 'scoped-handler-impl',
  instantiate: () => () => (event: string) => {},
  injectionToken: ({ scopeIds }) => scopedHandlerToken.for(scopeIds.join(':')),
});

// F stays the implementation's own, inferred with the token's contract
// flowing in from the function form just as from a plain token.
expectType<Injectable2<() => (event: string) => void>>(scopedHandlerImpl);

// The scope is typed: only `scopeIds` exists on it.
getInjectable2({
  id: 'scoped-handler-impl-2',
  instantiate: () => () => (event: string) => {},
  // @ts-expect-error - no such property on the registration scope
  injectionToken: ({ nope }) => scopedHandlerToken.for(String(nope)),
});

// The implementation must still satisfy the token's factory contract.
// @ts-expect-error - factory takes a number, the token wants a string
getInjectable2({
  id: 'scoped-handler-impl-3',
  instantiate: () => () => (event: number) => {},
  injectionToken: ({ scopeIds }) => scopedHandlerToken.for(scopeIds.join(':')),
});

// --- getInjectable (v1): same narrow-vs-wide behavior at inject sites ---

// Same Item / NarrowComponent / BroadComponent fixtures, v1 API: the token's
// generic is the instance type (not a factory) and `di.inject` returns the
// instance directly.

const itemToken1 = getInjectionToken<Item>({ id: 'item-1' });

const myItemImpl1 = getInjectable({
  id: 'my-item-1',
  injectionToken: itemToken1,
  instantiate: () => ({
    Component: myNarrowComponent,
    orderNumber: 50,
  }),
});

// Direct-injectable injection preserves the narrower instance shape.
expectType<NarrowComponent>(di.inject(myItemImpl1).Component);

// Token injection returns the wider contract.
expectType<BroadComponent>(di.inject(itemToken1).Component);

// An instance genuinely incompatible with the token is still a type error.
expectError(
  getInjectable({
    id: 'wrong-shape-1',
    injectionToken: itemToken1,
    instantiate: () => ({ wrong: true }),
  }),
);

// --- DiContainerForInjection2: inject2 returns factories inside new-style instantiate ---

const innerInjectable2 = getInjectable2({
  id: 'inner',
  consumptions: [handlerToken2, someGetNumberInjectionToken],
  instantiate: di => {
    // new-style injectable2 → returns factory directly
    const getParametric = di.inject(parametricInjectable2);
    expectType<(name: string, age: number) => { name: string; age: number }>(
      getParametric,
    );

    // new-style token2 → returns factory directly
    const getHandler = di.inject(handlerToken2);
    expectType<() => string>(getHandler);

    // old-style injectable without param → wrapped in () => I factory
    const getOldSingleton = di.inject(someInjectableToBeDecorated);
    expectType<() => () => 42>(getOldSingleton);

    // old-style injectable with param → wrapped in (param: P) => I factory
    const getOldParam = di.inject(someParameterInjectableToBeDecorated);
    expectType<(param: number) => string>(getOldParam);

    // old-style token without param → wrapped in () => I factory
    const getOldTokenValue = di.inject(someGetNumberInjectionToken);
    expectType<() => GetNumber>(getOldTokenValue);

    return () => 'result';
  },
});

// --- DiContainerForInjection2: injectMany returns ManyFactory inside new-style ---

const innerWithInjectMany = getInjectable2({
  id: 'inner-many',
  consumptions: [handlerManyToken2, wrapperToken2, someGetNumberInjectionToken],
  instantiate: di => {
    // token2 → returns ManyFactory
    const getHandlers = di.injectMany(handlerManyToken2);
    expectType<() => string[]>(getHandlers);

    // token2 with explicit ManyFactory → returns the explicit ManyFactory
    const getWrappers = di.injectMany(wrapperToken2);
    expectType<WrapperManyFactory>(getWrappers);

    // old-style token without param → returns () => I[]
    const getOldMany = di.injectMany(someGetNumberInjectionToken);
    expectType<() => GetNumber[]>(getOldMany);

    return () => 'result';
  },
});

// --- DiContainerForInjection2: hasRegistrations ---

const innerWithHasRegistrations = getInjectable2({
  id: 'inner-has-reg',
  instantiate: di => {
    expectType<boolean>(di.hasRegistrations(parametricInjectable2));
    expectType<boolean>(di.hasRegistrations(handlerToken2));
    expectType<boolean>(di.hasRegistrations(someInjectable));
    expectType<boolean>(di.hasRegistrations(someInjectionToken));

    return () => {};
  },
});

// --- DiContainerForInjection2: getNumberOfRegistrations ---

const innerWithGetNumberOfRegistrations = getInjectable2({
  id: 'inner-get-number-of-reg',
  instantiate: di => {
    expectType<number>(di.getNumberOfRegistrations(parametricInjectable2));
    expectType<number>(di.getNumberOfRegistrations(handlerToken2));
    expectType<number>(di.getNumberOfRegistrations(wrapperToken2));
    expectType<number>(di.getNumberOfRegistrations(someInjectable));
    expectType<number>(di.getNumberOfRegistrations(someInjectionToken));

    return () => {};
  },
});

// --- DiContainerForInjection2: registeredInLocalScope ---

const innerWithRegisteredInLocalScope = getInjectable2({
  id: 'inner-registered-in-local-scope',
  instantiate: di => {
    expectType<boolean>(di.registeredInLocalScope(parametricInjectable2));
    expectType<boolean>(di.registeredInLocalScope(handlerToken2));
    expectType<boolean>(di.registeredInLocalScope(wrapperToken2));
    expectType<boolean>(di.registeredInLocalScope(someInjectable));
    expectType<boolean>(di.registeredInLocalScope(someInjectionToken));

    return () => {};
  },
});

// --- DiContainerForInjection2: registeredInLocalScopeSubtree ---

const innerWithRegisteredInLocalScopeSubtree = getInjectable2({
  id: 'inner-registered-in-local-scope-subtree',
  instantiate: di => {
    expectType<boolean>(
      di.registeredInLocalScopeSubtree(parametricInjectable2),
    );
    expectType<boolean>(di.registeredInLocalScopeSubtree(handlerToken2));
    expectType<boolean>(di.registeredInLocalScopeSubtree(someInjectable));
    expectType<boolean>(di.registeredInLocalScopeSubtree(someInjectionToken));

    return () => {};
  },
});

// --- register/deregister accept both old and new ---

expectType<void>(di.register(nonParametricInjectable2));
expectType<void>(di.register(nonParametricInjectable2, someInjectable));
expectType<void>(di.deregister(nonParametricInjectable2));

// --- SpecificInjectionToken2 with typed specifiers ---

// A `.for()` factory that narrows the general contract per specifier mentions
// the specifier's own type parameter in its return type, which inference from
// an unannotated value cannot reconstruct — so the factory VALUE is annotated
// with the narrowing type and the trailing call takes it verbatim (the
// bag-era equivalent of the retired explicit-SF creator overload). The
// implementation assigns without a cast: its unknown-taking contract is
// contravariantly assignable to every specifier's narrowing.
type SomeSpecifierNarrowingFactory = <
  S extends TypedSpecifierWithType<'someType'>,
>(
  specifier: S,
) => SpecificInjectionToken2<{
  singleFactory: (arg: TypedSpecifierType<'someType', S>) => boolean;
  manyFactory: (arg: TypedSpecifierType<'someType', S>) => boolean[];
  // Children of this family are consumed singly, whatever the general
  // token's own cardinality is.
  cardinality: 'one';
}>;

const someSpecifierNarrowingFactory: SomeSpecifierNarrowingFactory =
  specifier =>
    getInjectionToken2<{
      singleFactory: (arg: unknown) => boolean;
      manyFactory: (arg: unknown) => boolean[];
    }>({
      id: `general-token2-narrowed-${specifier}`,
      speciality: specifier,
      cardinality: 'one',
    })();

const generalToken2WithSpecifier = getInjectionToken2<{
  singleFactory: (arg: unknown) => boolean;
  manyFactory: (arg: unknown) => boolean[];
}>({
  id: 'general-token2-with-specifier',
  cardinality: 'zero-or-many',
})(someSpecifierNarrowingFactory);

const someTypedSpecifier2 = getTypedSpecifier<{
  someType: string;
}>()('some-specifier');

const specificToken2 = generalToken2WithSpecifier.for(someTypedSpecifier2);

// public inject with specific token returns instance
expectType<boolean>(di.inject(specificToken2, 'hello'));

// the specific token's own cardinality is 'one', so it is not injectMany-able
// even though the general token it came from is a many-token
expectError(di.injectMany(specificToken2, 'hello'));
expectType<boolean[]>(di.injectMany(generalToken2WithSpecifier, 'hello'));

// wrong arg type is a type error
expectError(di.inject(specificToken2, 42));

// --- WithMeta variants: work for non-generic, lose generics for generic tokens ---

// Non-generic: injectWithMeta returns correctly typed meta wrapper
expectType<InjectionInstanceWithMeta<number>>(
  di.injectWithMeta(nonParametricInjectable2),
);
expectType<InjectionInstanceWithMeta<{ name: string; age: number }>>(
  di.injectWithMeta(parametricInjectable2, 'Alice', 30),
);

// Non-generic token: injectManyWithMeta returns correctly typed meta wrapper array
expectType<InjectionInstanceWithMeta<string>[]>(
  di.injectManyWithMeta(handlerManyToken2),
);

// Non-generic token with params: injectManyWithMeta works
expectType<InjectionInstanceWithMeta<{ id: string }>[]>(
  di.injectManyWithMeta(userServiceManyToken2, 'user-123'),
);

// Inside new-style: injectWithMeta for non-generic returns factory for meta wrapper
const innerWithMeta = getInjectable2({
  id: 'inner-with-meta',
  consumptions: [handlerToken2, handlerManyToken2],
  instantiate: di => {
    const getHandlerMeta = di.injectWithMeta(handlerToken2);
    expectType<() => InjectionInstanceWithMeta<string>>(getHandlerMeta);

    const getHandlersMeta = di.injectManyWithMeta(handlerManyToken2);
    expectType<() => InjectionInstanceWithMeta<string>[]>(getHandlersMeta);

    return () => {};
  },
});

// Known limitation: generic tokens lose type info in WithMeta variants.
// Use non-meta inject/injectMany for generic types instead.

// --- Purge typing ---

// purge with no args (purge entire branch)
di.purge();

// purge non-parametric injectable2 (no key parts)
di.purge(nonParametricInjectable2);

// purge non-parametric injectable2 with key parts is a type error
expectError(di.purge(nonParametricInjectable2, 'extra'));

// purge parametric injectable2 with correct key parts
di.purge(parametricInjectable2, 'Alice', 30);

// purge parametric injectable2 with partial key (prefix purge)
di.purge(parametricInjectable2, 'Alice');

// purge parametric injectable2 with no key (purge all instances)
di.purge(parametricInjectable2);

// purge parametric injectable2 with wrong key type is a type error
expectError(di.purge(parametricInjectable2, 42, 30));

// purge parametric injectable2 with too many key parts is a type error
expectError(di.purge(parametricInjectable2, 'Alice', 30, 'extra'));

// purge parametric token2 with correct key parts
di.purge(userServiceToken2, 'user-123');

// purge parametric token2 with no key (purge all)
di.purge(userServiceToken2);

// purge parametric token2 with wrong key type is a type error
expectError(di.purge(userServiceToken2, 42));

// purge non-parametric token2 (no key parts)
di.purge(handlerToken2);

// purge non-parametric token2 with key parts is a type error
expectError(di.purge(handlerToken2, 'extra'));

// purge old-style injectable with matching param
di.purge(someInjectableWithMatchingInstantiationParameters, 'some-key');

// purge old-style injectable with no key (purge all)
di.purge(someInjectableWithMatchingInstantiationParameters);

// purge old-style injectable without instantiation parameter (no key parts)
di.purge(someInjectableWithoutInstantiationParameter);

// purge old-style injectable without instantiation parameter with key is a type error
expectError(di.purge(someInjectableWithoutInstantiationParameter, 'extra'));

// --- Override2 typing for injectable2 / token2 (v2-shape stub) ---

// non-parametric injectable2: matching curried stub is OK
expectType<void>(di.override2(nonParametricInjectable2, () => () => 42));

// non-parametric injectable2: wrong return type is a type error
expectError(di.override2(nonParametricInjectable2, () => () => 'not-a-number'));

// parametric injectable2: matching curried stub is OK
expectType<void>(
  di.override2(parametricInjectable2, () => (name, age) => ({ name, age })),
);

// parametric injectable2: stub params are typed from the factory signature
di.override2(parametricInjectable2, () => (name, age) => {
  expectType<string>(name);
  expectType<number>(age);
  return { name, age };
});

// parametric injectable2: wrong arg type is a type error
expectError(
  di.override2(parametricInjectable2, () => (name: number, age) => ({
    name: String(name),
    age,
  })),
);

// parametric injectable2: wrong return type is a type error
expectError(
  di.override2(parametricInjectable2, () => (name, age) => ({
    name,
    age: String(age),
  })),
);

// injectable2: stub receives DiContainerForInjection2 (inject returns factories)
di.override2(parametricInjectable2, di => {
  const getHandler = di.inject(handlerToken2);
  expectType<() => string>(getHandler);
  return (name, age) => ({ name, age });
});

// non-parametric token2: matching stub is OK
expectType<void>(di.override2(handlerToken2, () => () => 'hello'));

// non-parametric token2: wrong return type is a type error
expectError(di.override2(handlerToken2, () => () => 42));

// parametric token2: matching stub is OK
expectType<void>(
  di.override2(userServiceToken2, () => userId => ({ id: userId })),
);

// parametric token2: wrong arg type is a type error
expectError(
  di.override2(userServiceToken2, () => (userId: number) => ({
    id: String(userId),
  })),
);

// parametric token2: wrong return shape is a type error
expectError(di.override2(userServiceToken2, () => userId => ({ userId })));

// earlyOverride2 carries the same injectable2 typing
expectType<void>(
  di.earlyOverride2(parametricInjectable2, () => (name, age) => ({
    name,
    age,
  })),
);
expectError(
  di.earlyOverride2(parametricInjectable2, () => (name, age) => ({
    name,
    age: String(age),
  })),
);

// curried stub preserves generics: wrapperToken2's factory is <T>(value: T) => { wrapped: T },
// and the override stub must itself return a function retaining that generic — something
// the old flat shape could not express because Parameters<F> collapsed T to unknown.
expectType<void>(
  di.override2(wrapperToken2, () => <T>(value: T) => ({ wrapped: value })),
);

// inside the generic inner arrow, `value` is a free T — so string-only operations fail.
// this would not error under the old flat shape, where `value` had already been widened to unknown.
expectError(
  di.override2(wrapperToken2, () => <T>(value: T) => ({
    wrapped: value.toUpperCase(),
  })),
);

// monomorphized inner arrow with a contradictory return shape fails the generic contract
expectError(
  di.override2(wrapperToken2, () => (value: string) => ({
    wrapped: 42,
  })),
);

// --- Override (v1-shape) cross-compat with injectable2 / token2 ---

// non-parametric injectable2 with v1-shape stub: (di, ...params) => instance
expectType<void>(di.override(nonParametricInjectable2, () => 42));

// non-parametric injectable2 with v1-shape: wrong return type is a type error
expectError(di.override(nonParametricInjectable2, () => 'not-a-number'));

// parametric injectable2 with v1-shape stub
expectType<void>(
  di.override(parametricInjectable2, (di, name, age) => ({ name, age })),
);

// parametric injectable2 with v1-shape: params typed from factory signature
di.override(parametricInjectable2, (di, name, age) => {
  expectType<string>(name);
  expectType<number>(age);
  return { name, age };
});

// --- Combined: typed specifier of InjectionToken2 + generic injectable2 factory ---

// A general token whose `.for(specifier)` monomorphizes a `brand` dimension from the
// specifier's type while the factory itself stays generic in `T`. The brand
// sits covariantly in the leaves' results, so no real implementation can
// assign to the narrowing annotation — the factory value is cast to it,
// honestly, since the runtime is parametric.
type BrandedWrapperSpecificFactory = <
  S extends TypedSpecifierWithType<'brand'>,
>(
  specifier: S,
) => SpecificInjectionToken2<{
  singleFactory: <T>(
    value: T,
  ) => { wrapped: T; brand: TypedSpecifierType<'brand', S> };
  manyFactory: <T>(
    value: T,
  ) => { wrapped: T; brand: TypedSpecifierType<'brand', S> }[];
  singleMetaFactory: (
    value: unknown,
  ) => InjectionInstanceWithMeta<{
    wrapped: unknown;
    brand: TypedSpecifierType<'brand', S>;
  }>;
  manyMetaFactory: (
    value: unknown,
  ) => InjectionInstanceWithMeta<{
    wrapped: unknown;
    brand: TypedSpecifierType<'brand', S>;
  }>[];
}>;

const brandedWrapperSpecificFactory = ((
  specifier: TypedSpecifierWithType<'brand'>,
) =>
  getInjectionToken2<{
    singleFactory: <T>(value: T) => { wrapped: T; brand: unknown };
    manyFactory: <T>(value: T) => { wrapped: T; brand: unknown }[];
    singleMetaFactory: (
      value: unknown,
    ) => InjectionInstanceWithMeta<{ wrapped: unknown; brand: unknown }>;
    manyMetaFactory: (
      value: unknown,
    ) => InjectionInstanceWithMeta<{ wrapped: unknown; brand: unknown }>[];
  }>({
    id: `branded-wrapper-${specifier}`,
    speciality: specifier,
    cardinality: 'zero-or-many',
  })()) as BrandedWrapperSpecificFactory;

const generalBrandedWrapperToken2 = getInjectionToken2<{
  singleFactory: <T>(value: T) => { wrapped: T; brand: unknown };
  manyFactory: <T>(value: T) => { wrapped: T; brand: unknown }[];
  singleMetaFactory: (
    value: unknown,
  ) => InjectionInstanceWithMeta<{ wrapped: unknown; brand: unknown }>;
  manyMetaFactory: (
    value: unknown,
  ) => InjectionInstanceWithMeta<{ wrapped: unknown; brand: unknown }>[];
}>({
  id: 'general-branded-wrapper',
  cardinality: 'zero-or-many',
})(brandedWrapperSpecificFactory);

const primaryBrandSpecifier = getTypedSpecifier<{ brand: 'primary' }>()(
  'primary-brand',
);

const primaryWrapperToken = generalBrandedWrapperToken2.for(
  primaryBrandSpecifier,
);

// `.for(specifier)` yields a token whose factory has `brand` pinned to 'primary'
// while `T` remains free.
expectAssignable<
  SpecificInjectionToken2<{
    singleFactory: <T>(value: T) => { wrapped: T; brand: 'primary' };
    manyFactory: <T>(value: T) => { wrapped: T; brand: 'primary' }[];
    singleMetaFactory: (
      value: unknown,
    ) => InjectionInstanceWithMeta<{ wrapped: unknown; brand: 'primary' }>;
    manyMetaFactory: (
      value: unknown,
    ) => InjectionInstanceWithMeta<{ wrapped: unknown; brand: 'primary' }>[];
  }>
>(primaryWrapperToken);

// An injectable2 implementing the specific token must honor both: the
// specifier's `brand: 'primary'` AND the factory's free `T`.
getInjectable2({
  id: 'primary-wrapper-impl',
  injectionToken: primaryWrapperToken,
  instantiate:
    () =>
    <T>(value: T) => ({
      wrapped: value,
      brand: 'primary' as const,
    }),
});

// Wrong brand violates the specifier-fixed type
expectError(
  getInjectable2({
    id: 'bad-brand-wrapper-impl',
    injectionToken: primaryWrapperToken,
    instantiate:
      () =>
      <T>(value: T) => ({
        wrapped: value,
        brand: 'secondary' as const,
      }),
  }),
);

// Override of the specifier-produced token preserves both brand and `T`
expectType<void>(
  di.override2(primaryWrapperToken, () => <T>(value: T) => ({
    wrapped: value,
    brand: 'primary' as const,
  })),
);

// Override with the wrong brand fails the specifier-fixed type
expectError(
  di.override2(primaryWrapperToken, () => <T>(value: T) => ({
    wrapped: value,
    brand: 'secondary' as const,
  })),
);

// unoverride accepts injectable2 and token2
di.unoverride(nonParametricInjectable2);
di.unoverride(parametricInjectable2);
di.unoverride(handlerToken2);
di.unoverride(userServiceToken2);

// ======================================================================
// instancePurgeCallbackToken type tests
// ======================================================================

// --- old-style targets are rejected at type level ---

const someOldStyleInjectableForPurge = getInjectable({
  id: 'some-old-style-for-purge',
  instantiate: () => 'irrelevant',
});

expectError(instancePurgeCallbackToken.for(someOldStyleInjectableForPurge));

const someOldStyleTokenForPurge = getInjectionToken<boolean, number>({
  id: 'some-old-style-token-for-purge',
});

expectError(instancePurgeCallbackToken.for(someOldStyleTokenForPurge));

// --- injectable2 target: curried callback, instance from ReturnType<F> ---

getInjectable2({
  id: 'purge-callback-for-parametric-2',
  injectionToken: instancePurgeCallbackToken.for(parametricInjectable2),
  instantiate:
    () =>
    () =>
    ({ instance }) =>
    (name, age) => {
      expectType<{ name: string; age: number }>(instance);
      expectType<string>(name);
      expectType<number>(age);
      return { name, age };
    },
});

// Wrong inner arrow arg type → type error
expectError(
  getInjectable2({
    id: 'purge-callback-wrong-arg',
    injectionToken: instancePurgeCallbackToken.for(parametricInjectable2),
    instantiate:
      () =>
      () =>
      ({ instance }) =>
      (name: number, age) => ({
        name: String(name),
        age,
      }),
  }),
);

// Wrong inner arrow return shape → type error
expectError(
  getInjectable2({
    id: 'purge-callback-wrong-return',
    injectionToken: instancePurgeCallbackToken.for(parametricInjectable2),
    instantiate:
      () =>
      () =>
      ({ instance }) =>
      (name, age) => ({
        name,
        age: String(age),
      }),
  }),
);

// Non-parametric injectable2: inner arrow takes no args
getInjectable2({
  id: 'purge-callback-for-nonparametric-2',
  injectionToken: instancePurgeCallbackToken.for(nonParametricInjectable2),
  instantiate:
    () =>
    () =>
    ({ instance }) =>
    () => {
      expectType<number>(instance);
      return 0;
    },
});

// --- injectable2 target: injection token2 ---

getInjectable2({
  id: 'purge-callback-for-user-service-token-2',
  injectionToken: instancePurgeCallbackToken.for(userServiceToken2),
  instantiate:
    () =>
    () =>
    ({ instance }) =>
    userId => {
      expectType<{ id: string }>(instance);
      expectType<string>(userId);
      return { id: userId };
    },
});

// --- generic factory target preserves T on the inner arrow ---

getInjectable2({
  id: 'purge-callback-for-wrapper-token',
  injectionToken: instancePurgeCallbackToken.for(wrapperToken2),
  instantiate:
    () =>
    () =>
    ({ instance }) =>
    <T>(value: T) => ({ wrapped: value }),
});

// Inside the generic inner arrow, value stays T — string-only ops fail
expectError(
  getInjectable2({
    id: 'purge-callback-wrapper-bad-t',
    injectionToken: instancePurgeCallbackToken.for(wrapperToken2),
    instantiate:
      () =>
      () =>
      ({ instance }) =>
      <T>(value: T) => ({ wrapped: value.toUpperCase() }),
  }),
);

// --- abstract base is not directly injectable/registrable ---

// direct inject of the abstract base is a type error
expectError(di.inject(instancePurgeCallbackToken));

// registering a callback against the abstract base (not .for(target)) is a type error
expectError(
  getInjectable2({
    id: 'bad-direct-registration',
    injectionToken: instancePurgeCallbackToken,
    instantiate: () => () => undefined,
  }),
);

// ---- Abstract tokens (getInjectionToken2 with a factory) ----

const abstractHandlerToken = getInjectionToken2<{ singleFactory: (name: string) => void }>(
  {
    id: 'abstract-handler',
    cardinality: 'zero-or-many',
  },
)(
  // Each specific token of this family is implemented once, which the factory
  // that builds those tokens declares.
  (specifier: string) =>
    getInjectionToken2<{ singleFactory: (name: string) => void }>({
      id: specifier,
      speciality: specifier,
      cardinality: 'one',
    })(),
);

// abstract token has correct type
expectAssignable<InjectionToken2<{ singleFactory: (name: string) => void }>>(
  abstractHandlerToken,
);

// .for() returns a non-abstract SpecificInjectionToken2
const specificFromAbstract = abstractHandlerToken.for('click');

// injecting specific token derived from abstract is OK
di.inject(specificFromAbstract, 'test');

// injecting abstract token directly is a TYPE ERROR
expectError(di.inject(abstractHandlerToken, 'test'));

// injectMany on abstract token is OK (returns empty array at runtime when no
// injectables are registered against the abstract token itself)
expectType<void[]>(di.injectMany(abstractHandlerToken, 'test'));

// registration introspection accepts abstract, specific-from-abstract and
// specifier-derived tokens as plain aliases
expectType<number>(di.getNumberOfRegistrations(abstractHandlerToken));
expectType<number>(di.getNumberOfRegistrations(specificFromAbstract));
expectType<number>(di.getNumberOfRegistrations(specificToken2));
expectType<boolean>(di.registeredInLocalScope(abstractHandlerToken));
expectType<boolean>(di.registeredInLocalScope(specificFromAbstract));
expectType<boolean>(di.registeredInLocalScope(specificToken2));
expectType<boolean>(di.registeredInLocalScopeSubtree(abstractHandlerToken));
expectType<boolean>(di.registeredInLocalScopeSubtree(specificFromAbstract));
expectType<boolean>(di.registeredInLocalScopeSubtree(specificToken2));

// injectWithMeta on abstract token is a TYPE ERROR
expectError(di.injectWithMeta(abstractHandlerToken, 'test'));

// injectManyWithMeta on abstract token is OK
expectType<InjectionInstanceWithMeta<void>[]>(
  di.injectManyWithMeta(abstractHandlerToken, 'test'),
);

// --- same operations via the v2, factory-returning inject surface ---

// inject2 on specific-from-abstract returns the factory itself
const getSpecificFromAbstract2 = di.inject2(specificFromAbstract);
expectType<void>(getSpecificFromAbstract2('test'));

// inject2 on abstract token directly is a TYPE ERROR
expectError(di.inject2(abstractHandlerToken));

// injectMany2 on abstract token returns its many-factory verbatim
expectType<void[]>(di.injectMany2(abstractHandlerToken)('test'));

// injectWithMeta2 on abstract token directly is a TYPE ERROR
expectError(di.injectWithMeta2(abstractHandlerToken));

// injectManyWithMeta2 on abstract token returns its many-factory, meta-wrapped
expectType<InjectionInstanceWithMeta<void>[]>(
  di.injectManyWithMeta2(abstractHandlerToken)('test'),
);

// implementing abstract token directly is a TYPE ERROR
expectError(
  getInjectable2({
    id: 'bad-impl',
    injectionToken: abstractHandlerToken,
    instantiate: () => (name: string) => {},
  }),
);

// implementing specific token from abstract is OK
getInjectable2({
  id: 'good-impl',
  injectionToken: specificFromAbstract,
  instantiate: () => (name: string) => {},
});

// --- Abstract token (has a factory) with a `.for()` that narrows per specifier ---

// Same shape as `generalToken2WithSpecifier` under a different specifier
// typing — and since a real factory value is given, the token is abstract.
type SomeAbstractSpecifierNarrowingFactory = <
  S extends TypedSpecifierWithType<'someAbstractType'>,
>(
  specifier: S,
) => SpecificInjectionToken2<{
  singleFactory: (arg: TypedSpecifierType<'someAbstractType', S>) => boolean;
  manyFactory: (arg: TypedSpecifierType<'someAbstractType', S>) => boolean[];
  cardinality: 'one';
}>;

const someAbstractSpecifierNarrowingFactory: SomeAbstractSpecifierNarrowingFactory =
  specifier =>
    getInjectionToken2<{
      singleFactory: (arg: unknown) => boolean;
      manyFactory: (arg: unknown) => boolean[];
    }>({
      id: `abstract-token2-narrowed-${specifier}`,
      speciality: specifier,
      cardinality: 'one',
    })();

const abstractTokenWithSpecifier = getInjectionToken2<{
  singleFactory: (arg: unknown) => boolean;
  manyFactory: (arg: unknown) => boolean[];
}>({
  id: 'abstract-token2-with-specifier',
  cardinality: 'zero-or-many',
})(someAbstractSpecifierNarrowingFactory);

const someAbstractTypedSpecifier = getTypedSpecifier<{
  someAbstractType: string;
}>()('some-abstract-specifier');

const specificFromAbstractWithSpecifier = abstractTokenWithSpecifier.for(
  someAbstractTypedSpecifier,
);

// .for() returns a non-abstract token, narrowed to the specifier's own type
expectType<boolean>(di.inject(specificFromAbstractWithSpecifier, 'hello'));

// wrong arg type is a type error
expectError(di.inject(specificFromAbstractWithSpecifier, 42));

// the specific token's own cardinality is 'one', so it is not injectMany-able
// even though the abstract token it came from is a many-token
expectError(di.injectMany(specificFromAbstractWithSpecifier, 'hello'));
expectType<boolean[]>(di.injectMany(abstractTokenWithSpecifier, 'hello'));

// injecting the abstract token directly is still a TYPE ERROR
expectError(di.inject(abstractTokenWithSpecifier, 'hello'));

// --- same operations via the v2, factory-returning inject surface ---

// inject2 on the specific token returns the narrowed factory itself
const getSpecificFromAbstractWithSpecifier2 = di.inject2(
  specificFromAbstractWithSpecifier,
);
expectType<boolean>(getSpecificFromAbstractWithSpecifier2('hello'));
expectError(getSpecificFromAbstractWithSpecifier2(42));

// injectMany2 on the abstract token returns its many-factory verbatim
expectType<boolean[]>(di.injectMany2(abstractTokenWithSpecifier)('hello'));

// injectMany2 on the specific token is a TYPE ERROR — its own cardinality is 'one'
expectError(di.injectMany2(specificFromAbstractWithSpecifier));

// inject2 on the abstract token directly is still a TYPE ERROR
expectError(di.inject2(abstractTokenWithSpecifier));

// --- getInjectionToken2(options)(specificInjectionTokenFactory): abstract, since a real factory is given ---

const abstractTokenWithCurriedFactory = getInjectionToken2<{ singleFactory: () => unknown }>({
  id: 'abstract-token-with-curried-factory',
  cardinality: 'zero-or-many',
})(<Speciality extends string>(speciality: Speciality) =>
  getInjectionToken2<{ singleFactory: () => { someProperty: Speciality } }>({
    id: speciality,
    speciality,
    cardinality: 'one',
  })(),
);

expectType<{ someProperty: 'some-speciality' }>(
  di.inject(abstractTokenWithCurriedFactory.for('some-speciality')),
);

// a widened `string` implementation no longer satisfies the specific token
expectError(
  getInjectable2({
    id: 'bad-impl-non-curried',
    injectionToken: abstractTokenWithCurriedFactory.for('some-speciality'),
    instantiate: () => (): { someProperty: string } => ({
      someProperty: 'anything',
    }),
  }),
);

// multi-level specificity, each level supplying its own factory — each
// intermediate level is abstract, since it carries its own factory:
// `.for('some-specifier-1').for(42)`. Level1/Level2 are plain
// `string`/`number` here — the non-generic shape must keep inferring
// cleanly through nesting without any default on the factory-call's `SF`
// (see the comment on `InjectionToken2FactoryCall`); the generic shape has
// its own test right below.
const abstractTokenWithTwoLevels = getInjectionToken2<{ singleFactory: () => unknown }>({
  id: 'abstract-token-with-two-levels',
  cardinality: 'zero-or-many',
})((level1: string) =>
  getInjectionToken2<{ singleFactory: () => unknown }>({
    id: `abstract-token-with-two-levels-${level1}`,
    speciality: level1,
    cardinality: 'zero-or-many',
  })((level2: number) =>
    getInjectionToken2<{ singleFactory: () => { level1: string; level2: number } }>({
      id: String(level2),
      speciality: level2,
      cardinality: 'one',
    })(),
  ),
);

expectType<{ level1: string; level2: number }>(
  di.inject(abstractTokenWithTwoLevels.for('some-specifier-1').for(42)),
);

// the same two-level family with *generic* factories at both levels: each
// `.for()` must narrow per-value, all the way down. This is the regression
// test for the erasure a default on the factory-call's `SF` used to cause —
// an intermediate level's generic factory, checked while the outer factory
// was itself being inferred, got its type parameters instantiated to `any`
// against the default's non-generic contextual signature, losing every
// level's narrowing (see the comment on `InjectionToken2FactoryCall`).
const abstractTokenWithTwoGenericLevels = getInjectionToken2<{ singleFactory: () => unknown }>({
  id: 'abstract-token-with-two-generic-levels',
  cardinality: 'zero-or-many',
})(<Level1 extends string>(level1: Level1) =>
  getInjectionToken2<{ singleFactory: () => unknown }>({
    id: `abstract-token-with-two-generic-levels-${level1}`,
    speciality: level1,
    cardinality: 'zero-or-many',
  })(<Level2 extends number>(level2: Level2) =>
    getInjectionToken2<{ singleFactory: () => { level1: Level1; level2: Level2 } }>({
      id: String(level2),
      speciality: level2,
      cardinality: 'one',
    })(),
  ),
);

expectType<{ level1: 'some-specifier-1'; level2: 42 }>(
  di.inject(abstractTokenWithTwoGenericLevels.for('some-specifier-1').for(42)),
);

// ======================================================================
// Disciplined type parameters: Factory alias, defaults, Alias union, exports
// ======================================================================

import {
  Factory,
  Alias,
  Alias1,
  Alias2,
  ManyFactory,
  InjectMany,
  InjectMany2,
  InjectWithMeta,
  InjectWithMeta2,
  InjectManyWithMeta,
  InjectManyWithMeta2,
  HasRegistrations2,
  Meta,
  ToWithMetaFactory,
  ToWithMetaManyFactory,
} from '.';

// --- Defaults: bare types resolve to the Factory default ---

const anyInjectable2: Injectable2 = nonParametricInjectable2;
expectAssignable<Injectable2>(parametricInjectable2);
expectAssignable<Injectable2>(transientInjectable2);

expectAssignable<InjectionToken2>(handlerToken2);
expectAssignable<InjectionToken2>(userServiceToken2);

expectAssignable<InjectionToken2>(abstractHandlerToken);

// Abstract tokens are built by the same creator as concrete ones, so they
// carry the same alias type; `__abstract` is what tells them apart.
expectType<'injection-token2'>(abstractHandlerToken.aliasType);
expectType<true>(abstractHandlerToken.__abstract);

// Heterogeneous v2 collection — previously required Injectable2<any>
const everyInjectable2: Injectable2[] = [
  nonParametricInjectable2,
  parametricInjectable2,
  transientInjectable2,
];

// --- Factory alias ---

expectAssignable<Factory>((x: number) => x);
expectAssignable<Factory>(() => 'hi');
expectAssignable<Factory>((name: string, age: number) => ({ name, age }));

// --- ManyFactory<F> ---

type _AutoManySimple = ManyFactory<(name: string) => number>;
expectAssignable<_AutoManySimple>((name: string) => [1, 2]);

type _AutoManyZeroArg = ManyFactory<() => string>;
expectAssignable<_AutoManyZeroArg>(() => ['a', 'b']);

// --- Meta ---

const sampleMeta: Meta = { id: 'hello' };
expectType<string>(sampleMeta.id);

// --- Exported helper interfaces are nominally usable as types ---

type _Im = InjectMany;
type _Im2 = InjectMany2;
type _Iwm = InjectWithMeta;
type _Iwm2 = InjectWithMeta2;
type _Imwm = InjectManyWithMeta;
type _Imwm2 = InjectManyWithMeta2;
type _Hr2 = HasRegistrations2;
type _Twmf = ToWithMetaFactory<(x: number) => string>;
type _Twmmf = ToWithMetaManyFactory<(x: number) => string>;

// --- Alias / Alias1 / Alias2 ---

const v1Aliases: Alias1[] = [
  someInjectable,
  someStringInjectionToken,
  someInjectableWithInstantiationParameter,
  someInjectableWithMatchingInstantiationParameters,
];

const v2Aliases: Alias2[] = [
  nonParametricInjectable2,
  handlerToken2,
  abstractHandlerToken,
];

const everyAlias: Alias[] = [...v1Aliases, ...v2Aliases];

// permitSideEffects accepts any Alias member:
di.permitSideEffects(handlerToken2);
di.permitSideEffects(someInjectable);
di.permitSideEffects(abstractHandlerToken);

// hasRegistrations accepts any Alias member:
di.hasRegistrations(handlerToken2);
di.hasRegistrations(someInjectable);

// --- tags is now string[] ---

getInjectable2({
  id: 'tagged',
  instantiate: () => () => 1,
  tags: ['some-tag', 'another'],
});

expectError(
  getInjectable2({
    id: 'badly-tagged',
    instantiate: () => () => 1,
    tags: [42],
  }),
);

// --- injection tokens carry tags ---

const taggedV1Token = getInjectionToken<string>({
  id: 'tagged-v1-token',
  tags: ['some-tag'],
});

expectType<string[] | undefined>(taggedV1Token.tags);

expectError(
  getInjectionToken<string>({
    id: 'badly-tagged-v1-token',
    tags: [42],
  }),
);

const taggedV2Token = getInjectionToken2<{ singleFactory: () => string }>({
  cardinality: 'zero-or-many',
  id: 'tagged-v2-token',
  tags: ['some-tag'],
})();

expectType<string[] | undefined>(taggedV2Token.tags);

expectError(
  getInjectionToken2<{ singleFactory: () => string }>({
    cardinality: 'zero-or-many',
    id: 'badly-tagged-v2-token',
    tags: [42],
  })(),
);

const taggedAbstractToken = getInjectionToken2<{ singleFactory: () => string }>({
  cardinality: 'zero-or-many',
  id: 'tagged-abstract-token',
  tags: ['some-tag'],
})(idBasedSpecificToken2<() => string, ManyFactory<() => string>, 'zero-or-many'>());

expectType<string[] | undefined>(taggedAbstractToken.tags);

expectError(
  getInjectionToken2<{ singleFactory: () => string }>({
    cardinality: 'zero-or-many',
    id: 'badly-tagged-abstract-token',
    tags: [42],
  })(),
);

expectType<'injectionToken'>(injectionTokenTag);

// --- createContainer takes no options bag; injection decorators are always available ---

expectError(createContainer('some-container', { injectionDecorators: true }));

// --- preInjectCallbackToken ---

import {
  preInjectCallbackToken,
  ContainerRoot,
  PreInjectCallback,
  PreInjectCallbackKind,
  PreInjectCallbackSpecificFactory,
} from '.';

expectAssignable<
  InjectionToken2<{ singleFactory: Factory; manyFactory: ManyFactory; specificTokenFactory: PreInjectCallbackSpecificFactory }>
>(preInjectCallbackToken);

const somePreInjectCallback: PreInjectCallback = (
  alias,
  kind,
  injectingInjectable,
) => {
  expectType<Alias | ContainerRoot>(injectingInjectable);
  expectType<Alias>(alias);
  expectType<PreInjectCallbackKind>(kind);
};

expectType<'inject' | 'injectMany'>(null as unknown as PreInjectCallbackKind);

// A callback registers against a .for-scoped token; the factory is curried.
getInjectable2({
  id: 'some-pre-inject-callback',
  injectionToken: preInjectCallbackToken.for(someStringInjectionToken),
  instantiate: () => () => somePreInjectCallback,
});

// .for accepts an injectable, tokens (v1 and v2), and a string tag.
preInjectCallbackToken.for(someInjectable);
preInjectCallbackToken.for(handlerToken2);
preInjectCallbackToken.for('some-tag');

// Mis-typed callbacks are rejected.
expectError(
  getInjectable2({
    id: 'badly-typed-pre-inject-callback',
    injectionToken: preInjectCallbackToken.for('some-tag'),
    instantiate: () => () => (alias: string, kind: number) => {},
  }),
);

expectError(
  getInjectable2({
    id: 'not-a-callback',
    injectionToken: preInjectCallbackToken.for('some-tag'),
    instantiate: () => () => 42,
  }),
);

// instantiationDecoratorToken is typed correctly for v1 injectables and injection tokens

const someFunctionInjectableToBeDecorated = getInjectable({
  id: 'some-function-injectable-to-be-decorated',
  instantiate: (di, param) => (arg1: string, arg2: boolean) => {},
  lifecycle: lifecycleEnum.keyedSingleton({
    getInstanceKey: (di, param: number) => param,
  }),
});

const someFunctionDecoration = getInjectable2({
  id: 'some-function-injectable-to-be-decorated',
  instantiate: di => () => instantiate => (di, param) => (arg1, arg2) => {
    expectType<Instantiate<(arg1: string, arg2: boolean) => void, number>>(
      instantiate,
    );
    expectType<number>(param);
    expectType<string>(arg1);
    expectType<boolean>(arg2);
  },
  injectionToken: instantiationDecoratorToken.for(
    someFunctionInjectableToBeDecorated,
  ),
});

// instantiationDecoratorToken is typed correctly when decorating based on tags

// expect single params to be an error since it could be an arbitrary number of params
const someTagDecoration = expectError(
  getInjectable2({
    id: 'some-tag-decoration',
    instantiate: di => () => instantiate => (di, param) =>
      instantiate(di, param),
    injectionToken: instantiationDecoratorToken.for('some-tag'),
  }),
);

// works as expected with spreading of arguments
const someTagDecoration2 = getInjectable2({
  id: 'some-tag-decoration2',
  instantiate:
    di =>
    () =>
    instantiate =>
    (di, ...param) =>
      instantiate(di, ...param),
  injectionToken: instantiationDecoratorToken.for('some-tag'),
});

// Trying to map the collected from spread args as a single argument is wrong
const someTagDecoration3 = expectError(
  getInjectable2({
    id: 'some-tag-decoration3',
    instantiate:
      di =>
      () =>
      instantiate =>
      (di, ...param) =>
        instantiate(di, param),
    injectionToken: instantiationDecoratorToken.for('some-tag'),
  }),
);

// returning a wrong type in the decorator is considered an error
const someTagDecoration4 = expectError(
  getInjectable2({
    id: 'some-tag-decoration4',
    instantiate:
      di =>
      () =>
      instantiate =>
      (di, ...param) =>
        10,
    injectionToken: instantiationDecoratorToken.for('some-tag'),
  }),
);

// ==== Cardinality of injection tokens ====

type GetGreeting = (name: string) => string;

const cardinalityOneToken = getInjectionToken2<{ singleFactory: GetGreeting }>({
  id: 'cardinality-one',
  cardinality: 'one',
})();

const cardinalityMaybeToken = getInjectionToken2<{ singleFactory: GetGreeting }>({
  id: 'cardinality-maybe',
  cardinality: 'zero-or-one',
})();

const cardinalityManyToken = getInjectionToken2<{ singleFactory: GetGreeting }>({
  id: 'cardinality-many',
  cardinality: 'zero-or-many',
})();

const cardinalityNonEmptyManyToken = getInjectionToken2<{ singleFactory: GetGreeting }>({
  id: 'cardinality-non-empty-many',
  cardinality: 'one-or-many',
})();

// --- cardinality is mandatory ---

// given no cardinality, creating a token is not OK
expectError(getInjectionToken2<{ singleFactory: GetGreeting }>({ id: 'no-cardinality' })());

// given an unknown cardinality, creating a token is not OK
expectError(
  getInjectionToken2<{ singleFactory: GetGreeting }>({
    id: 'unknown-cardinality',
    cardinality: 'sometimes',
  })(),
);

// given a specific token built with an unknown cardinality, it is not OK
expectError(
  getInjectionToken2<{ singleFactory: GetGreeting }>({
    id: 'unknown-specific-cardinality',
    speciality: 'some-speciality',
    cardinality: 'sometimes',
  })(),
);

// a specific token made with no cardinality, which is deprecated, is typed as
// of every cardinality: its type cannot take its family's
expectType<Cardinality | undefined>(
  getInjectionToken2<{ singleFactory: GetGreeting }>({
    id: 'inheriting-specific',
    speciality: 'some-speciality',
  })().cardinality,
);

// given options built up separately, whose cardinality widened to `string`,
// creating a token is not OK
const widenedOptions = { id: 'widened', cardinality: 'one' };
expectError(getInjectionToken2<{ singleFactory: GetGreeting }>(widenedOptions)());

// given options frozen as literals, creating a token is OK
const constOptions = { id: 'const-options', cardinality: 'one' } as const;
expectType<'one' | undefined>(
  getInjectionToken2<{ singleFactory: GetGreeting }>(constOptions)().cardinality,
);

// --- the declared cardinality is carried on the token ---

expectType<'one' | undefined>(cardinalityOneToken.cardinality);
expectType<'zero-or-one' | undefined>(cardinalityMaybeToken.cardinality);
expectType<'zero-or-many' | undefined>(cardinalityManyToken.cardinality);
expectType<'one-or-many' | undefined>(cardinalityNonEmptyManyToken.cardinality);

// --- each cardinality gets the consumption shape it declares ---

expectType<ManyFactory<GetGreeting>>(cardinalityManyToken.manyTemplate);
expectType<MaybeResultFactory<GetGreeting>>(cardinalityMaybeToken.manyTemplate);
expectType<NonEmptyManyFactory<GetGreeting>>(
  cardinalityNonEmptyManyToken.manyTemplate,
);

// --- only the matching consumption API accepts each token ---

// given cardinality 'one', injecting singly is OK and injecting many is not
expectType<string>(di.inject(cardinalityOneToken, 'some-name'));
expectError(di.injectMany(cardinalityOneToken, 'some-name'));

// given the many-cardinalities, injecting many is OK and injecting singly is not
expectType<string[]>(di.injectMany(cardinalityManyToken, 'some-name'));
expectError(di.inject(cardinalityManyToken, 'some-name'));

// v1 normalizes even one-or-many to a plain array; the non-empty tuple is
// injectMany2's factory-returning domain
expectType<string[]>(di.injectMany(cardinalityNonEmptyManyToken, 'some-name'));
expectError(di.inject(cardinalityNonEmptyManyToken, 'some-name'));

// given cardinality 'zero-or-one', neither single nor many injection accepts it
expectError(di.inject(cardinalityMaybeToken, 'some-name'));
expectError(di.injectMany(cardinalityMaybeToken, 'some-name'));

// the same gating applies to the factory-returning and with-meta variants
expectType<GetGreeting>(di.inject2(cardinalityOneToken));
expectError(di.inject2(cardinalityManyToken));
expectType<ManyFactory<GetGreeting>>(di.injectMany2(cardinalityManyToken));
expectError(di.injectMany2(cardinalityOneToken));
expectError(di.injectWithMeta(cardinalityManyToken, 'some-name'));
expectError(di.injectManyWithMeta(cardinalityOneToken, 'some-name'));

// injectMaybeWithMeta2 accepts only 'zero-or-one' tokens, unwrapping to the
// single meta-wrapped instance or undefined
expectType<(name: string) => InjectionInstanceWithMeta<string> | undefined>(
  di.injectMaybeWithMeta2(cardinalityMaybeToken),
);
expectError(di.injectMaybeWithMeta2(cardinalityOneToken));
expectError(di.injectMaybeWithMeta2(cardinalityManyToken));
expectError(di.injectMaybeWithMeta2(cardinalityNonEmptyManyToken));

// --- a token of unknown cardinality cannot be consumed at all ---

// given a token annotated without a cardinality, it holds a token of any
// cardinality — which is enough to register it, but not to consume it
declare const tokenOfUnknownCardinality: InjectionToken2<{ singleFactory: GetGreeting }>;

expectType<boolean>(di.hasRegistrations(tokenOfUnknownCardinality));
expectType<boolean>(di.registeredInLocalScope(tokenOfUnknownCardinality));
expectType<number>(di.getNumberOfRegistrations(tokenOfUnknownCardinality));
expectType<void>(di.purge(tokenOfUnknownCardinality));
expectError(di.inject(tokenOfUnknownCardinality, 'some-name'));
expectError(di.injectMany(tokenOfUnknownCardinality, 'some-name'));

// every declared cardinality is assignable to that wide annotation
expectAssignable<InjectionToken2<{ singleFactory: GetGreeting }>>(cardinalityOneToken);
expectAssignable<InjectionToken2<{ singleFactory: GetGreeting }>>(cardinalityMaybeToken);
expectAssignable<InjectionToken2<{ singleFactory: GetGreeting }>>(cardinalityManyToken);
expectAssignable<InjectionToken2<{ singleFactory: GetGreeting }>>(cardinalityNonEmptyManyToken);
expectAssignable<InjectionToken2>(cardinalityMaybeToken);

// --- per-cardinality annotation aliases ---

expectAssignable<SingleInjectionToken2<GetGreeting>>(cardinalityOneToken);
expectAssignable<MaybeInjectionToken2<GetGreeting>>(cardinalityMaybeToken);
expectAssignable<ManyInjectionToken2<GetGreeting>>(cardinalityManyToken);
expectAssignable<NonEmptyManyInjectionToken2<GetGreeting>>(
  cardinalityNonEmptyManyToken,
);

// --- `.for()` children carry the cardinality --- (see heteroCardinalityToken
// below — cardinalityOneToken itself has no factory, since nothing here
// consumes it via `.for()`)

// given a factory that declares a cardinality for the tokens it builds,
// `.for()` children carry that one instead of the general token's
const heteroCardinalityToken = getInjectionToken2<{ singleFactory: GetGreeting }>({
  id: 'hetero-cardinality',
  cardinality: 'zero-or-many',
})((specifier: string) =>
  getInjectionToken2<{ singleFactory: GetGreeting }>({
    id: specifier,
    speciality: specifier,
    cardinality: 'one',
  })(),
);

expectType<'zero-or-many' | undefined>(heteroCardinalityToken.cardinality);
expectType<'one' | undefined>(heteroCardinalityToken.for('a').cardinality);

// so the general token is injected many, and its children singly
expectType<string[]>(di.injectMany(heteroCardinalityToken, 'some-name'));
expectType<string>(di.inject(heteroCardinalityToken.for('a'), 'some-name'));
expectError(di.inject(heteroCardinalityToken, 'some-name'));
expectError(di.injectMany(heteroCardinalityToken.for('a'), 'some-name'));

// --- the `.for()` factory's type is inferred from the value it is given ---

declare function someSpecificTokenFactory(
  specifier: string,
): SpecificInjectionToken2<{ singleFactory: GetGreeting; manyFactory: ManyFactory<GetGreeting>; specificTokenFactory: any; cardinality: 'zero-or-many' }>;

const tokenWithInferredSpecificFactory = getInjectionToken2<{ singleFactory: GetGreeting }>({
  id: 'inferred-specific-factory',
  cardinality: 'zero-or-many',
})(someSpecificTokenFactory);

expectType<typeof someSpecificTokenFactory>(
  tokenWithInferredSpecificFactory.for,
);
expectType<string[]>(
  di.injectMany(tokenWithInferredSpecificFactory.for('a'), 'some-name'),
);

// --- generic factories keep their generic through an explicit many-factory ---

type GetWrapped = <T>(value: T) => { wrapped: T };
// The mandated meta slots for GetWrapped-contract bags — generic
// singleFactory bags must spell every factory slot.
type GetWrappedMetaFactory = <T>(
  value: T,
) => InjectionInstanceWithMeta<{ wrapped: T }>;
type GetWrappedManyMetaFactory = <T>(
  value: T,
) => InjectionInstanceWithMeta<{ wrapped: T }>[];
type GetWrappedMaybeMetaFactory = <T>(
  value: T,
) => InjectionInstanceWithMeta<{ wrapped: T }> | undefined;

const genericManyToken = getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: <T>(value: T) => { wrapped: T }[] }>({
  id: 'generic-many',
  cardinality: 'zero-or-many',
})();

const genericNonEmptyManyToken = getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: <T>(value: T) => [{ wrapped: T }, ...{ wrapped: T }[]] }>({
  id: 'generic-non-empty-many',
  cardinality: 'one-or-many',
})();

// the explicit many-factory is returned verbatim, so `T` survives injection
const getWrappedMany = di.injectMany2(genericManyToken);
expectType<{ wrapped: string }[]>(getWrappedMany('some-string' as string));
expectType<{ wrapped: number }[]>(di.injectMany2(genericManyToken)(42));

const getWrappedNonEmptyMany = di.injectMany2(genericNonEmptyManyToken);
expectType<[{ wrapped: string }, ...{ wrapped: string }[]]>(
  getWrappedNonEmptyMany('some-string' as string),
);

// --- an abstract token (has a factory) keeps a generic factory's genericity too ---

const abstractGenericManyToken = getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: <T>(value: T) => { wrapped: T }[] }>({
  id: 'abstract-generic-many',
  cardinality: 'zero-or-many',
})(idBasedSpecificToken2<GetWrapped, <T>(value: T) => { wrapped: T }[], 'zero-or-many'>());

// the explicit many-factory is returned verbatim through injectMany2, so `T`
// survives injection even though the token is abstract
const getAbstractWrappedMany = di.injectMany2(abstractGenericManyToken);
expectType<{ wrapped: string }[]>(
  getAbstractWrappedMany('some-string' as string),
);
expectType<{ wrapped: number }[]>(di.injectMany2(abstractGenericManyToken)(42));

// --- an explicit consumption factory must have the shape its cardinality
// --- implies, generics included

type WrappedManyFactory = <T>(value: T) => { wrapped: T }[];
type WrappedMaybeFactory = <T>(value: T) => { wrapped: T } | undefined;
type WrappedNonEmptyManyFactory = <T>(
  value: T,
) => [{ wrapped: T }, ...{ wrapped: T }[]];
// Yields a value and never nothing — the shape a maybe-token must not have.
type WrappedBareFactory = <T>(value: T) => { wrapped: T };

// given cardinality 'one', a many-shaped slot is OK and the others are not
getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: WrappedManyFactory }>({
  id: 'one-with-many-shape',
  cardinality: 'one',
})();
getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: WrappedNonEmptyManyFactory }>({
  id: 'one-with-non-empty-many-shape',
  cardinality: 'one',
})();
expectError(
  getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: WrappedMaybeFactory }>({
    id: 'one-with-maybe-shape',
    cardinality: 'one',
  })(),
);
expectError(
  getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: WrappedBareFactory }>({
    id: 'one-with-bare-shape',
    cardinality: 'one',
  })(),
);

// given cardinality 'zero-or-one', only a shape that admits undefined is OK —
// the factory is handed back verbatim, so one that always yields a value would
// deny the very absence the cardinality is about
getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; maybeMetaFactory: GetWrappedMaybeMetaFactory; singleFactory: GetWrapped; maybeFactory: WrappedMaybeFactory }>({
  id: 'maybe-with-maybe-shape',
  cardinality: 'zero-or-one',
})();
expectError(
  getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; maybeMetaFactory: GetWrappedMaybeMetaFactory; singleFactory: GetWrapped; maybeFactory: WrappedBareFactory }>({
    id: 'maybe-with-bare-shape',
    cardinality: 'zero-or-one',
  })(),
);
expectError(
  getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; maybeMetaFactory: GetWrappedMaybeMetaFactory; singleFactory: GetWrapped; maybeFactory: WrappedManyFactory }>({
    id: 'maybe-with-many-shape',
    cardinality: 'zero-or-one',
  })(),
);
expectError(
  getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; maybeMetaFactory: GetWrappedMaybeMetaFactory; singleFactory: GetWrapped; maybeFactory: WrappedNonEmptyManyFactory }>({
    id: 'maybe-with-non-empty-many-shape',
    cardinality: 'zero-or-one',
  })(),
);

// given cardinality 'zero-or-many', array-yielding shapes are OK
getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: WrappedManyFactory }>({
  id: 'many-with-many-shape',
  cardinality: 'zero-or-many',
})();
getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: WrappedNonEmptyManyFactory }>({
  id: 'many-with-non-empty-many-shape',
  cardinality: 'zero-or-many',
})();
expectError(
  getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: WrappedMaybeFactory }>({
    id: 'many-with-maybe-shape',
    cardinality: 'zero-or-many',
  })(),
);
expectError(
  getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: WrappedBareFactory }>({
    id: 'many-with-bare-shape',
    cardinality: 'zero-or-many',
  })(),
);

// given cardinality 'one-or-many', only a non-empty tuple is OK — a plain
// array would deny the guarantee that indexing the first element is safe
getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: WrappedNonEmptyManyFactory }>({
  id: 'non-empty-many-with-non-empty-many-shape',
  cardinality: 'one-or-many',
})();
expectError(
  getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: WrappedManyFactory }>({
    id: 'non-empty-many-with-many-shape',
    cardinality: 'one-or-many',
  })(),
);
expectError(
  getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: WrappedMaybeFactory }>({
    id: 'non-empty-many-with-maybe-shape',
    cardinality: 'one-or-many',
  })(),
);
expectError(
  getInjectionToken2<{ singleMetaFactory: GetWrappedMetaFactory; manyMetaFactory: GetWrappedManyMetaFactory; singleFactory: GetWrapped; manyFactory: WrappedBareFactory }>({
    id: 'non-empty-many-with-bare-shape',
    cardinality: 'one-or-many',
  })(),
);

// the maybe-gate holds too: a 'zero-or-one' maybeFactory must include
// undefined in its result
expectError(
  getInjectionToken2<{
    singleFactory: GetWrapped;
    maybeFactory: WrappedBareFactory;
    singleMetaFactory: GetWrappedMetaFactory;
    maybeMetaFactory: GetWrappedMaybeMetaFactory;
  }>({
    id: 'maybe-with-bare-shape',
    cardinality: 'zero-or-one',
  })(),
);

// and a mismatch in the parameters, not just the result, is still caught
expectError(
  getInjectionToken2<{ singleFactory: (x: string) => number; manyFactory: (x: number) => number[] }>({
    id: 'mismatched-parameters',
    cardinality: 'zero-or-many',
  })(),
);

// --- implementing a token of any cardinality ---

// the implementation's own factory stays narrow, whatever the token's arity
const cardinalityManyImpl = getInjectable2({
  id: 'cardinality-many-impl',
  injectionToken: cardinalityManyToken,
  instantiate: () => (name: string) => `hello ${name}`,
});

expectType<string>(di.inject(cardinalityManyImpl, 'some-name'));

const cardinalityMaybeImpl = getInjectable2({
  id: 'cardinality-maybe-impl',
  injectionToken: cardinalityMaybeToken,
  instantiate: () => (name: string) => `hello ${name}`,
});

expectType<string>(di.inject(cardinalityMaybeImpl, 'some-name'));

// a factory incompatible with the token is still a type error
expectError(
  getInjectable2({
    id: 'wrong-factory-for-cardinality-token',
    injectionToken: cardinalityManyToken,
    instantiate: () => (wrong: number) => wrong,
  }),
);

// ==== injectMaybe ====

// given a token declared 'zero-or-one', injecting maybe yields the token's
// maybe-factory, whose result is the instance or undefined
expectType<MaybeResultFactory<GetGreeting>>(
  di.injectMaybe2(cardinalityMaybeToken),
);
expectType<string | undefined>(
  di.injectMaybe2(cardinalityMaybeToken)('a-name'),
);

// no tuple and no destructuring at the call site
const maybeGreeting = di.injectMaybe2(cardinalityMaybeToken)('a-name');
expectAssignable<string | undefined>(maybeGreeting);
expectNotType<string>(maybeGreeting);

// given any other cardinality, injecting maybe is not OK
expectError(di.injectMaybe2(cardinalityOneToken));
expectError(di.injectMaybe2(cardinalityManyToken));
expectError(di.injectMaybe2(cardinalityNonEmptyManyToken));
expectError(di.injectMaybe2(tokenOfUnknownCardinality));

// injectables carry no cardinality, so they are not injectable maybe either
expectError(di.injectMaybe2(nonParametricInjectable2));

// The root container suffixes its factory-returning members, and only those,
// so the unsuffixed name is not one of them there.
type RootHasUnsuffixedInjectMaybe = 'injectMaybe' extends keyof DiContainer
  ? true
  : false;
expectType<false>(false as RootHasUnsuffixedInjectMaybe);

// Inside an `instantiate` every member is factory-returning, so none carries
// the suffix.
type ScopedHasSuffixedInjectMaybe =
  'injectMaybe2' extends keyof DiContainerForInjection2 ? true : false;
expectType<false>(false as ScopedHasSuffixedInjectMaybe);

getInjectable2({
  id: 'maybe-member-naming',
  consumptions: [cardinalityMaybeToken],

  instantiate: di => {
    expectType<MaybeResultFactory<GetGreeting>>(
      di.injectMaybe(cardinalityMaybeToken),
    );

    return () => 'irrelevant';
  },
});

// `.for()` children of a 'zero-or-one' token are injectable maybe
const maybeTokenWithForChild = getInjectionToken2<{ singleFactory: GetGreeting }>({
  id: 'cardinality-maybe-with-for',
  cardinality: 'zero-or-one',
})(idBasedSpecificToken2<GetGreeting, MaybeResultFactory<GetGreeting>, 'zero-or-one'>());

expectType<string | undefined>(
  di.injectMaybe2(maybeTokenWithForChild.for('a'))('a-name'),
);

// a generic factory keeps its generic through injectMaybe, given the maybe
// shape was supplied explicitly
const genericMaybeToken = getInjectionToken2<{
  singleFactory: GetWrapped;
  maybeFactory: <T>(value: T) => { wrapped: T } | undefined;
  singleMetaFactory: GetWrappedMetaFactory;
  maybeMetaFactory: <T>(
    value: T,
  ) => InjectionInstanceWithMeta<{ wrapped: T }> | undefined;
}>({
  id: 'generic-maybe',
  cardinality: 'zero-or-one',
})();

const getWrappedMaybe = di.injectMaybe2(genericMaybeToken);
expectType<{ wrapped: string } | undefined>(
  getWrappedMaybe('some-string' as string),
);
expectType<{ wrapped: number } | undefined>(getWrappedMaybe(42));

// inside an instantiate, the same gating applies
getInjectable2({
  id: 'maybe-consumer',
  consumptions: [cardinalityMaybeToken, cardinalityManyToken],

  instantiate: di => {
    expectType<MaybeResultFactory<GetGreeting>>(
      di.injectMaybe(cardinalityMaybeToken),
    );
    // declared, but its cardinality still decides the API
    expectError(di.injectMaybe(cardinalityManyToken));

    return () => 'irrelevant';
  },
});

// ==== Consumption declarations ====

const consumedOneToken = getInjectionToken2<{ singleFactory: GetGreeting }>({
  id: 'consumed-one',
  cardinality: 'one',
})();

const consumedManyToken = getInjectionToken2<{ singleFactory: GetGreeting }>({
  id: 'consumed-many',
  cardinality: 'zero-or-many',
})();

const consumedMaybeToken = getInjectionToken2<{ singleFactory: GetGreeting }>({
  id: 'consumed-maybe',
  cardinality: 'zero-or-one',
})();

const undeclaredToken = getInjectionToken2<{ singleFactory: (count: number) => boolean }>({
  id: 'undeclared',
  cardinality: 'one',
})();

const undeclaredManyToken = getInjectionToken2<{ singleFactory: (count: number) => boolean }>({
  id: 'undeclared-many',
  cardinality: 'zero-or-many',
})();

const undeclaredMaybeToken = getInjectionToken2<{ singleFactory: (count: number) => boolean }>({
  id: 'undeclared-maybe',
  cardinality: 'zero-or-one',
})();

declare const someConsumedInjectable: Injectable2<(n: number) => string>;

// --- what was declared is injectable, through the API its cardinality picks ---

const declaringInjectable = getInjectable2({
  id: 'declaring',
  consumptions: [consumedOneToken, consumedManyToken, consumedMaybeToken],

  instantiate: di => {
    expectType<GetGreeting>(di.inject(consumedOneToken));
    expectType<ManyFactory<GetGreeting>>(di.injectMany(consumedManyToken));
    expectType<MaybeResultFactory<GetGreeting>>(
      di.injectMaybe(consumedMaybeToken),
    );

    // the withMeta variants are gated the same way
    expectType<(name: string) => InjectionInstanceWithMeta<string>>(
      di.injectWithMeta(consumedOneToken),
    );
    expectType<(name: string) => InjectionInstanceWithMeta<string>[]>(
      di.injectManyWithMeta(consumedManyToken),
    );
    expectType<(name: string) => InjectionInstanceWithMeta<string> | undefined>(
      di.injectMaybeWithMeta(consumedMaybeToken),
    );

    // a declared token is still bound to its own consumption API
    expectError(di.injectMany(consumedOneToken));
    expectError(di.inject(consumedManyToken));
    expectError(di.injectMaybe(consumedOneToken));

    // an undeclared token is rejected outright
    expectError(di.inject(undeclaredToken));
    expectError(di.injectMany(undeclaredManyToken));
    expectError(di.injectMaybe(undeclaredMaybeToken));
    expectError(di.injectWithMeta(undeclaredToken));
    expectError(di.injectManyWithMeta(undeclaredManyToken));
    expectError(di.injectMaybeWithMeta(undeclaredMaybeToken));

    // injectables need no declaration
    expectType<(n: number) => string>(di.inject(someConsumedInjectable));

    return () => 'irrelevant';
  },
});

expectType<Injectable2<() => string>>(declaringInjectable);
expectType<readonly Consumption[] | undefined>(
  declaringInjectable.consumptions,
);

// --- declaring nothing means injecting no tokens ---

getInjectable2({
  id: 'declaring-nothing',

  instantiate: di => {
    expectError(di.inject(undeclaredToken));
    expectError(di.injectMany(undeclaredManyToken));
    expectError(di.injectMaybe(undeclaredMaybeToken));
    expectError(di.injectWithMeta(undeclaredToken));
    expectError(di.injectManyWithMeta(undeclaredManyToken));
    expectError(di.injectMaybeWithMeta(undeclaredMaybeToken));

    // injectables are still injectable
    expectType<(n: number) => string>(di.inject(someConsumedInjectable));
    expectType<(n: number) => InjectionInstanceWithMeta<string>>(
      di.injectWithMeta(someConsumedInjectable),
    );

    return () => 'irrelevant';
  },
});

// an explicitly empty declaration is the same thing
getInjectable2({
  id: 'declaring-empty',
  consumptions: [],

  instantiate: di => {
    expectError(di.inject(undeclaredToken));

    return () => 'irrelevant';
  },
});

// --- declaring a token covers its `.for()` derivatives ---

const familyToken = getInjectionToken2<{ singleFactory: GetGreeting }>({
  id: 'family',
  cardinality: 'zero-or-many',
})((specifier: string) =>
  getInjectionToken2<{ singleFactory: GetGreeting }>({
    id: specifier,
    speciality: specifier,
    cardinality: 'one',
  })(),
);

getInjectable2({
  id: 'declaring-family',
  consumptions: [familyToken],

  instantiate: di => {
    // the general token, as declared
    expectType<ManyFactory<GetGreeting>>(di.injectMany(familyToken));

    // and any of its children, including specifiers computed at runtime
    expectType<GetGreeting>(di.inject(familyToken.for('a')));
    expectType<GetGreeting>(di.inject(familyToken.for(['a', 'b'].join('-'))));

    return () => 'irrelevant';
  },
});

// declaring only a child does not cover the general token
getInjectable2({
  id: 'declaring-child-only',
  consumptions: [familyToken.for('a')],

  instantiate: di => {
    expectType<GetGreeting>(di.inject(familyToken.for('a')));
    expectError(di.injectMany(familyToken));

    return () => 'irrelevant';
  },
});

// --- declarations accept every kind of token ---

getInjectable2({
  id: 'declaring-mixed',

  consumptions: [
    consumedOneToken,
    consumedManyToken,
    consumedMaybeToken,
    cardinalityNonEmptyManyToken,
    abstractHandlerToken,
    someGetNumberInjectionToken,
  ],

  instantiate: di => {
    expectType<GetGreeting>(di.inject(consumedOneToken));
    expectType<NonEmptyManyFactory<GetGreeting>>(
      di.injectMany(cardinalityNonEmptyManyToken),
    );
    expectType<() => GetNumber[]>(di.injectMany(someGetNumberInjectionToken));

    return () => 'irrelevant';
  },
});

// what is not an alias at all is rejected
expectError(
  getInjectable2({
    id: 'declaring-a-string',
    consumptions: ['some-token'],
    instantiate: () => () => 'irrelevant',
  }),
);

expectError(
  getInjectable2({
    id: 'declaring-an-injectable',
    consumptions: [someConsumedInjectable],
    instantiate: () => () => 'irrelevant',
  }),
);

// --- an instantiate written as a named function annotates its di ---

const namedInstantiate = (
  di: ConsumptionDi<typeof consumedOneToken>,
): GetGreeting => {
  const getGreeting = di.inject(consumedOneToken);

  return name => getGreeting(name);
};

getInjectable2({
  id: 'declaring-with-named-instantiate',
  consumptions: [consumedOneToken],
  instantiate: namedInstantiate,
});

// --- the scope is structural, so a token of identical shape slips through ---

// This is why the container enforces declarations at runtime too: nothing at
// the type level separates two tokens with the same factory and cardinality.
const identicallyShapedToken = getInjectionToken2<{ singleFactory: GetGreeting }>({
  id: 'identically-shaped',
  cardinality: 'one',
})();

getInjectable2({
  id: 'declaring-shape',
  consumptions: [consumedOneToken],

  instantiate: di => {
    expectType<GetGreeting>(di.inject(identicallyShapedToken));

    return () => 'irrelevant';
  },
});

// ==== validate ====

expectType<ValidationReport>(di.validate());
expectType<number>(di.validate().verifiedInjectables.count);
expectType<string[]>(di.validate().verifiedInjectables.ids);
expectType<number>(di.validate().unverifiedInjectables.count);
expectType<string[]>(di.validate().unverifiedInjectables.ids);
expectType<UnverifiableConsumption[]>(di.validate().unverifiableConsumptions);
expectType<string>(di.validate().unverifiableConsumptions[0].injectableId);
expectType<string>(di.validate().unverifiableConsumptions[0].consumptionId);

// validating takes no arguments
expectError(di.validate('some-argument'));

// creating a container is unchanged — validation is a container method, not an
// option
expectType<DiContainer>(createContainer('some-container'));

// injectMany works on v1 injection tokens with generic specific injection factories correctly

type SomeSpecifier<Req, Res> = TypedSpecifier<string, { req: Req; res: Res }>;

const someSpecificInjectionToken2 = getInjectionToken<
  (req: unknown) => unknown,
  void,
  <Req, Res>(
    specifier: SomeSpecifier<Req, Res>,
  ) => SpecificInjectionToken<(req: Req) => Res, void>
>({
  id: 'some-specific-2',
});

expectType<((req: unknown) => unknown)[]>(
  di.injectMany(someSpecificInjectionToken2),
);
expectType<((req: string) => number)[]>(
  di.injectMany(
    someSpecificInjectionToken2.for(
      getTypedSpecifier<{ req: string; res: number }>()('some-specifier'),
    ),
  ),
);

// injectManyWithMeta works on v1 injection tokens with generic specific injection factories correctly
expectType<InjectionInstanceWithMeta<(req: unknown) => unknown>[]>(
  di.injectManyWithMeta(someSpecificInjectionToken2),
);
expectType<InjectionInstanceWithMeta<(req: string) => number>[]>(
  di.injectManyWithMeta(
    someSpecificInjectionToken2.for(
      getTypedSpecifier<{ req: string; res: number }>()('some-specifier'),
    ),
  ),
);

// injectWithMeta works on v1 injection tokens with generic specific injection factories correctly
expectType<InjectionInstanceWithMeta<(req: unknown) => unknown>>(
  di.injectWithMeta(someSpecificInjectionToken2),
);
expectType<InjectionInstanceWithMeta<(req: string) => number>>(
  di.injectWithMeta(
    someSpecificInjectionToken2.for(
      getTypedSpecifier<{ req: string; res: number }>()('some-specifier'),
    ),
  ),
);

const someInjectionTokenWithMoreSpecificArrayMultiFactory = getInjectionToken2<{ singleFactory: () => unknown; manyFactory: () => number[] }>({
  cardinality: 'zero-or-many',
  id: 'some-id',
})();

// injectMany from a v1 injectable should be typed based on the MF of a v2 token
expectType<number[]>(
  di.injectMany(someInjectionTokenWithMoreSpecificArrayMultiFactory),
);

// injectManyWithMeta from a v1 injectable should be typed based on the MF of a v2 token
expectType<InjectionInstanceWithMeta<number>[]>(
  di.injectManyWithMeta(someInjectionTokenWithMoreSpecificArrayMultiFactory),
);

// injectMany from a v2 injectable should be typed based on the MF of a v2 token
getInjectable2({
  id: 'some-id',
  consumptions: [someInjectionTokenWithMoreSpecificArrayMultiFactory],
  instantiate: di => () => {
    expectType<number[]>(
      di.injectMany(someInjectionTokenWithMoreSpecificArrayMultiFactory)(),
    );
  },
});

// injectManyWithMeta from a v2 injectable should be typed based on the MF of a v2 token
getInjectable2({
  id: 'some-id',
  consumptions: [someInjectionTokenWithMoreSpecificArrayMultiFactory],
  instantiate: di => () => {
    expectType<InjectionInstanceWithMeta<number>[]>(
      di.injectManyWithMeta(
        someInjectionTokenWithMoreSpecificArrayMultiFactory,
      )(),
    );
  },
});

// ---- Same fix, for tokens whose factory takes an instantiation parameter ----

const someParametricTokenWithMoreSpecificArrayMultiFactory = getInjectionToken2<{ singleFactory: (id: string) => unknown; manyFactory: (id: string) => number[] }>({
  cardinality: 'zero-or-many',
  id: 'some-parametric-token-with-more-specific-array-multi-factory',
})();

// v1 injectMany requires the instantiation parameter and is typed by the MF
expectType<number[]>(
  di.injectMany(
    someParametricTokenWithMoreSpecificArrayMultiFactory,
    'some-id-param',
  ),
);
expectError(
  di.injectMany(someParametricTokenWithMoreSpecificArrayMultiFactory, 42),
);
expectError(
  di.injectMany(someParametricTokenWithMoreSpecificArrayMultiFactory),
);

// v1 injectManyWithMeta likewise
expectType<InjectionInstanceWithMeta<number>[]>(
  di.injectManyWithMeta(
    someParametricTokenWithMoreSpecificArrayMultiFactory,
    'some-id-param',
  ),
);

// v2 injectMany returns the MF verbatim, parameter typing intact
getInjectable2({
  id: 'some-parametric-consumer',
  consumptions: [someParametricTokenWithMoreSpecificArrayMultiFactory],
  instantiate: di => () => {
    const getMany = di.injectMany(
      someParametricTokenWithMoreSpecificArrayMultiFactory,
    );

    expectType<(id: string) => number[]>(getMany);
    expectType<number[]>(getMany('some-id-param'));
    expectError(getMany(42));
    expectError(getMany());

    expectType<(id: string) => InjectionInstanceWithMeta<number>[]>(
      di.injectManyWithMeta(
        someParametricTokenWithMoreSpecificArrayMultiFactory,
      ),
    );
  },
});

// ---- Same fix, for tokens whose instantiation parameter is generic ----

const someGenericParamTokenWithCustomMultiFactory = getInjectionToken2<{ singleFactory: <T>(value: T) => unknown; manyFactory: <T>(value: T) => T[] }>({
  cardinality: 'zero-or-many',
  id: 'some-generic-param-token-with-custom-multi-factory',
})();

// v1 injectMany applies the parameter immediately, so the generic collapses
// to its constraint — the MF still decides the (array) result shape
expectType<unknown[]>(
  di.injectMany(someGenericParamTokenWithCustomMultiFactory, 'some-value'),
);
expectError(di.injectMany(someGenericParamTokenWithCustomMultiFactory));

// v1 injectManyWithMeta likewise
expectType<InjectionInstanceWithMeta<unknown>[]>(
  di.injectManyWithMeta(
    someGenericParamTokenWithCustomMultiFactory,
    'some-value',
  ),
);

// v2 injectMany returns the MF verbatim, so the generic survives and each
// call narrows by its own instantiation parameter
getInjectable2({
  id: 'some-generic-param-consumer',
  consumptions: [someGenericParamTokenWithCustomMultiFactory],
  instantiate: di => () => {
    const getMany = di.injectMany(someGenericParamTokenWithCustomMultiFactory);

    expectType<<T>(value: T) => T[]>(getMany);
    expectType<string[]>(getMany('some-string'));
    expectType<number[]>(getMany(42));

    // withMeta returns the token's with-meta slot, which by default derives
    // from the many-factory and so erases the generic to its constraint —
    // see below for declaring the slot explicitly to keep the generic
    expectType<(value: unknown) => InjectionInstanceWithMeta<unknown>[]>(
      di.injectManyWithMeta(someGenericParamTokenWithCustomMultiFactory),
    );
  },
});

// ---- Explicit with-meta slots: generics survive the withMeta consumers ----

type SomeGenericWithMetaFactory = <T>(value: T) => InjectionInstanceWithMeta<T>;
type SomeGenericWithMetaManyFactory = <T>(
  value: T,
) => InjectionInstanceWithMeta<T>[];

// The slots are stamped by the creator, straight from the bag.
const someTokenWithExplicitWithMetaShapes = getInjectionToken2<{
  singleFactory: <T>(value: T) => T;
  manyFactory: <T>(value: T) => T[];
  singleMetaFactory: SomeGenericWithMetaFactory;
  manyMetaFactory: SomeGenericWithMetaManyFactory;
}>({
  cardinality: 'zero-or-many',
  id: 'some-token-with-explicit-with-meta-shapes',
})();

// injectManyWithMeta2 returns the declared slot verbatim...
expectType<SomeGenericWithMetaManyFactory>(
  di.injectManyWithMeta2(someTokenWithExplicitWithMetaShapes),
);

// ...so each call narrows by its own instantiation parameter
expectType<InjectionInstanceWithMeta<string>[]>(
  di.injectManyWithMeta2(someTokenWithExplicitWithMetaShapes)(
    'some-string' as string,
  ),
);
expectType<InjectionInstanceWithMeta<number>[]>(
  di.injectManyWithMeta2(someTokenWithExplicitWithMetaShapes)(42 as number),
);

// the consumption-gated variant behaves the same
getInjectable2({
  id: 'some-consumer-of-explicit-with-meta-shapes',
  consumptions: [someTokenWithExplicitWithMetaShapes],
  instantiate: di => () => {
    expectType<SomeGenericWithMetaManyFactory>(
      di.injectManyWithMeta(someTokenWithExplicitWithMetaShapes),
    );
  },
});

// ---- injectMaybeWithMeta: typed by the token's cardinality-shaped WMF slot ----

// a custom maybe-factory narrows the meta-wrapped result the same way a
// custom multi-factory narrows injectManyWithMeta
const someMaybeTokenWithMoreSpecificMaybeFactory = getInjectionToken2<{ singleFactory: () => unknown; maybeFactory: () => number | undefined }>({
  cardinality: 'zero-or-one',
  id: 'some-maybe-token-with-more-specific-maybe-factory',
})();

expectType<() => InjectionInstanceWithMeta<number> | undefined>(
  di.injectMaybeWithMeta2(someMaybeTokenWithMoreSpecificMaybeFactory),
);

getInjectable2({
  id: 'some-consumer-of-specific-maybe-factory',
  consumptions: [someMaybeTokenWithMoreSpecificMaybeFactory],
  instantiate: di => () => {
    expectType<() => InjectionInstanceWithMeta<number> | undefined>(
      di.injectMaybeWithMeta(someMaybeTokenWithMoreSpecificMaybeFactory),
    );
  },
});

// an explicitly declared generic slot survives, like the many variant's
const someMaybeTokenWithExplicitWithMetaShape = getInjectionToken2<{
  singleFactory: <T>(value: T) => T;
  maybeFactory: <T>(value: T) => T | undefined;
  singleMetaFactory: (value: unknown) => InjectionInstanceWithMeta<unknown>;
  maybeMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T> | undefined;
}>({
  cardinality: 'zero-or-one',
  id: 'some-maybe-token-with-explicit-with-meta-shape',
})();

expectType<<T>(value: T) => InjectionInstanceWithMeta<T> | undefined>(
  di.injectMaybeWithMeta2(someMaybeTokenWithExplicitWithMetaShape),
);
expectType<InjectionInstanceWithMeta<number> | undefined>(
  di.injectMaybeWithMeta2(someMaybeTokenWithExplicitWithMetaShape)(
    42 as number,
  ),
);

// ---- Named type-parameter slots: the bag alternative to the positional tail ----

// A bare bag and the bare positional form resolve to the same type; every
// omitted slot gets the same default either way. The annotations live on
// parameters rather than initialized consts: a const's reference is
// control-flow narrowed out of the abstract|concrete union by its
// initializer, which would make the identity check compare a narrowed type.
// Calling the checker with a real token proves both spellings accept it.
const bareBagEqualsBarePositional = (
  positional: InjectionToken2<{ singleFactory: (x: number) => string }>,
  bag: InjectionToken2<{ singleFactory: (x: number) => string }>,
) => {
  expectType<InjectionToken2<{ singleFactory: (x: number) => string }>>(
    positional,
  );
  expectType<InjectionToken2<{ singleFactory: (x: number) => string }>>(bag);
};

const someBagComparisonToken = getInjectionToken2<{ singleFactory: (x: number) => string }>({
  id: 'some-bag-comparison-token',
  cardinality: 'one',
})();

bareBagEqualsBarePositional(someBagComparisonToken, someBagComparisonToken);

// singleFactory is mandatory: a bag without the contract factory is a
// mistake, not a wide annotation — the positional form covers "any factory".
expectError((token: InjectionToken2<{}>) => token);
expectError((token: InjectionToken2<{ cardinality: 'one' }>) => token);

// A non-generic factory deliberately producing `unknown` mandates nothing
// extra — it is not mistaken for a collapsed generic.
const someUnknownProducingToken = getInjectionToken2<{ singleFactory: () => unknown }>({
  id: 'some-unknown-producing-token',
  cardinality: 'one',
})();

expectType<
  InjectionToken2<{
    singleFactory: () => unknown;
    cardinality: 'one';
    specificTokenFactory: undefined;
  }>
>(someUnknownProducingToken);

// A GENERIC singleFactory makes every derived factory slot mandatory —
// manyFactory and both meta slots would otherwise silently collapse the
// generic to its constraint.
expectError(
  (
    token: InjectionToken2<{
      singleFactory: <T>(value: T) => T;
      cardinality: 'zero-or-many';
    }>,
  ) => token,
);
expectError(
  (
    token: InjectionToken2<{
      singleFactory: <T>(value: T) => T;
      manyFactory: <T>(value: T) => T[];
      cardinality: 'zero-or-many';
    }>,
  ) => token,
);

// A bag that pins cardinality without manyFactory derives the consumption
// shape from the cardinality — like the creators do, and unlike the
// positional form, whose MF slot precedes C — so a declared token matches
// the bag annotation exactly, not merely assignably; spelling the derived
// manyFactory out gives the same type again.
const bagHandlerToken = getInjectionToken2<{ singleFactory: () => string }>({
  id: 'bag-handler',
  cardinality: 'one',
})();

expectType<
  InjectionToken2<{
    singleFactory: () => string;
    cardinality: 'one';
    specificTokenFactory: undefined;
  }>
>(bagHandlerToken);

expectType<
  InjectionToken2<{
    singleFactory: () => string;
    manyFactory: ManyFactory<() => string>;
    cardinality: 'one';
    specificTokenFactory: undefined;
  }>
>(bagHandlerToken);

// The bag reads wide the same way the positional defaults do: a declared
// token is assignable to the less-pinned spellings of itself.
expectAssignable<
  InjectionToken2<{ singleFactory: () => string; cardinality: 'one' }>
>(bagHandlerToken);
expectAssignable<InjectionToken2<{ singleFactory: () => string }>>(
  bagHandlerToken,
);

// Each cardinality's bag annotation is accepted by exactly the consumption
// API the cardinality picks — and a creator's token assigns to the
// annotation directly.
const bagAnnotatedOneToken: InjectionToken2<{
  singleFactory: (x: number) => string;
  cardinality: 'one';
  specificTokenFactory: undefined;
}> = getInjectionToken2<{ singleFactory: (x: number) => string }>({
  id: 'bag-annotated-one',
  cardinality: 'one',
})();
expectType<string>(di.inject(bagAnnotatedOneToken, 42));
expectError(di.injectMany(bagAnnotatedOneToken, 42));

const bagAnnotatedManyToken: InjectionToken2<{
  singleFactory: (x: number) => string;
  cardinality: 'zero-or-many';
  specificTokenFactory: undefined;
}> = getInjectionToken2<{ singleFactory: (x: number) => string }>({
  id: 'bag-annotated-many',
  cardinality: 'zero-or-many',
})();
expectType<string[]>(di.injectMany(bagAnnotatedManyToken, 42));
expectError(di.inject(bagAnnotatedManyToken, 42));

const bagAnnotatedMaybeToken: InjectionToken2<{
  singleFactory: (x: number) => string;
  cardinality: 'zero-or-one';
  specificTokenFactory: undefined;
}> = getInjectionToken2<{ singleFactory: (x: number) => string }>({
  id: 'bag-annotated-maybe',
  cardinality: 'zero-or-one',
})();
expectType<(x: number) => string | undefined>(
  di.injectMaybe2(bagAnnotatedMaybeToken),
);

// A bag-annotated token implements and registers like any other.
getInjectable2({
  id: 'some-implementation-via-bag-annotated-token',
  instantiate: () => (x: number) => String(x),
  injectionToken: bagAnnotatedOneToken,
});

// A custom manyFactory in the bag narrows injectMany, verbatim through the
// factory-returning surface.
const bagCustomManyToken: InjectionToken2<{
  singleFactory: () => unknown;
  manyFactory: () => number[];
  cardinality: 'zero-or-many';
  specificTokenFactory: undefined;
}> = getInjectionToken2<{ singleFactory: () => unknown; manyFactory: () => number[] }>({
  id: 'bag-custom-many',
  cardinality: 'zero-or-many',
})();
expectType<number[]>(di.injectMany(bagCustomManyToken));
expectType<() => number[]>(di.injectMany2(bagCustomManyToken));

// The with-meta slots via the slots-bag creator: the bag is the creator's
// sole type argument and the slots are stamped on the returned token — no
// cast involved. A generic singleFactory mandates every factory slot, so
// nothing collapses silently; a slot whose collapsed `unknown`-product
// shape is genuinely wanted is spelled that way deliberately
// (singleMetaFactory here).
const someBagTokenWithExplicitWithMetaShapes = getInjectionToken2<{
  singleFactory: <T>(value: T) => T;
  manyFactory: <T>(value: T) => T[];
  singleMetaFactory: (value: unknown) => InjectionInstanceWithMeta<unknown>;
  manyMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>[];
}>({
  cardinality: 'zero-or-many',
  id: 'some-bag-token-with-explicit-with-meta-shapes',
})();

expectType<<T>(value: T) => InjectionInstanceWithMeta<T>[]>(
  di.injectManyWithMeta2(someBagTokenWithExplicitWithMetaShapes),
);
expectType<InjectionInstanceWithMeta<number>[]>(
  di.injectManyWithMeta2(someBagTokenWithExplicitWithMetaShapes)(42 as number),
);

const someBagOneTokenWithExplicitWithMetaShape = getInjectionToken2<{
  singleFactory: <T>(value: T) => T;
  manyFactory: (value: unknown) => unknown[];
  singleMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>;
  manyMetaFactory: (value: unknown) => InjectionInstanceWithMeta<unknown>[];
}>({
  cardinality: 'one',
  id: 'some-bag-one-token-with-explicit-with-meta-shape',
})();

expectType<<T>(value: T) => InjectionInstanceWithMeta<T>>(
  di.injectWithMeta2(someBagOneTokenWithExplicitWithMetaShape),
);
expectType<InjectionInstanceWithMeta<number>>(
  di.injectWithMeta2(someBagOneTokenWithExplicitWithMetaShape)(42 as number),
);

// The creator enforces the same bag rules: a generic singleFactory without
// every explicit factory slot is rejected...
expectError(
  getInjectionToken2<{
    singleFactory: <T>(value: T) => T;
    manyFactory: <T>(value: T) => T[];
  }>({
    id: 'some-collapsing-creator-bag',
    cardinality: 'zero-or-many',
  }),
);

// ...a creator bag does not carry what the call already infers — cardinality
// comes from the runtime option, the specific-token factory from the
// trailing call...
expectError(
  getInjectionToken2<{
    singleFactory: () => string;
    cardinality: 'one';
  }>({
    id: 'some-cardinality-carrying-creator-bag',
    cardinality: 'one',
  }),
);

// ...and a manyFactory whose shape disagrees with the given cardinality's
// consumption shape is rejected, like the positional creator's overloads
// reject it.
expectError(
  getInjectionToken2<{
    singleFactory: () => string;
    manyFactory: () => string | undefined;
  }>({
    id: 'some-shape-disagreeing-creator-bag',
    cardinality: 'zero-or-many',
  }),
);

// ...a 'zero-or-one' maybeFactory must REQUIRE undefined in its result, not
// merely permit it — the factory is handed back verbatim, and yields
// nothing when no implementation is registered...
expectError(
  getInjectionToken2<{
    singleFactory: () => string;
    maybeFactory: () => string;
  }>({
    id: 'some-never-undefined-maybe-creator-bag',
    cardinality: 'zero-or-one',
  }),
);

// ...the consumption slot is a cardinality-honest pair — the many- keys are
// rejected on a 'zero-or-one' creator...
expectError(
  getInjectionToken2<{
    singleFactory: () => string;
    manyFactory: () => string | undefined;
  }>({
    id: 'some-many-keyed-maybe-creator-bag',
    cardinality: 'zero-or-one',
  }),
);

// ...the maybe- keys on a many-cardinality creator...
expectError(
  getInjectionToken2<{
    singleFactory: () => string;
    maybeFactory: () => string | undefined;
  }>({
    id: 'some-maybe-keyed-many-creator-bag',
    cardinality: 'zero-or-many',
  }),
);

// ...both pair members at once are rejected in any bag...
expectError(
  (
    token: InjectionToken2<{
      singleFactory: () => string;
      manyFactory: () => string[];
      maybeFactory: () => string | undefined;
    }>,
  ) => token,
);

// ...and an annotation bag pinning a cardinality must use its pair member.
expectError(
  (
    token: InjectionToken2<{
      singleFactory: () => string;
      manyFactory: () => string[];
      cardinality: 'zero-or-one';
    }>,
  ) => token,
);
expectError(
  (
    token: InjectionToken2<{
      singleFactory: () => string;
      maybeFactory: () => string | undefined;
      cardinality: 'zero-or-many';
    }>,
  ) => token,
);

// A custom maybeFactory in the bag narrows the maybe surfaces, verbatim.
const bagCustomMaybeToken: InjectionToken2<{
  singleFactory: () => unknown;
  maybeFactory: () => number | undefined;
  cardinality: 'zero-or-one';
  specificTokenFactory: undefined;
}> = getInjectionToken2<{
  singleFactory: () => unknown;
  maybeFactory: () => number | undefined;
}>({
  id: 'bag-custom-maybe',
  cardinality: 'zero-or-one',
})();
expectType<() => number | undefined>(di.injectMaybe2(bagCustomMaybeToken));

// ...the trailing call's factory must produce leaves of the bag's own
// contract...
const someForeignContractLeafTokenFactory = (specifier: string) =>
  getInjectionToken2<{ singleFactory: () => number }>({
    id: `some-foreign-contract-leaf-${specifier}`,
    speciality: specifier,
    cardinality: 'one',
  })();

expectError(
  getInjectionToken2<{ singleFactory: () => string }>({
    id: 'some-foreign-leaf-creator-bag',
    cardinality: 'one',
  })(someForeignContractLeafTokenFactory),
);

// ...the meta slots must be factories — junk values, or an explicit
// `undefined` that would silence the generic-collapse mandate, are
// rejected in creator bags and annotation bags alike...
expectError(
  getInjectionToken2<{
    singleFactory: <T>(value: T) => T;
    manyFactory: <T>(value: T) => T[];
    singleMetaFactory: 42;
    manyMetaFactory: null;
  }>({
    id: 'some-junk-meta-creator-bag',
    cardinality: 'zero-or-many',
  }),
);
expectError(
  (
    token: InjectionToken2<{
      singleFactory: <T>(value: T) => T;
      manyFactory: <T>(value: T) => T[];
      singleMetaFactory: undefined;
      manyMetaFactory: undefined;
    }>,
  ) => token,
);

// ...and an OVERLOADED singleFactory mandates the explicit slots too — the
// derived defaults would see only its last call signature.
expectError(
  (
    token: InjectionToken2<{
      singleFactory: { (x: string): string; (x: number): number };
    }>,
  ) => token,
);

// A no-cardinality speciality leaf is the identical type through either
// form — the bag creator's wide-cardinality manyFactory default matches the
// positional creator's.
const someBagNoCardinalityLeafToken = getInjectionToken2<{
  singleFactory: () => string;
}>({
  id: 'some-bag-no-cardinality-leaf',
  speciality: 'some-speciality',
})();
const somePositionalNoCardinalityLeafToken = getInjectionToken2<{ singleFactory: () => string }>({
  id: 'some-positional-no-cardinality-leaf',
  speciality: 'some-speciality',
})();
expectType<typeof somePositionalNoCardinalityLeafToken>(
  someBagNoCardinalityLeafToken,
);
expectType<typeof someBagNoCardinalityLeafToken>(
  somePositionalNoCardinalityLeafToken,
);

// Typed specifiers give the maximal scenarios' `.for()` factories
// something to narrow by: each leaf's slots keep their own generic, with
// the generic's bound narrowed to the specifier's declared instance type —
// per-specifier narrowing and per-call narrowing at once.
const someStringInstanceSpecifier = getTypedSpecifier<{
  instanceType: string;
}>()('some-string-instance-specifier');

const someNumberInstanceSpecifier = getTypedSpecifier<{
  instanceType: number;
}>()('some-number-instance-specifier');

// The maximal generic bag: every spellable slot spelled, every factory
// generic, and a real `.for()` factory whose leaves keep the generics too.
// Both tokens are built with the slots-bag creator — no positional type
// parameters, no casts, and nothing inferable repeated: cardinality comes
// from the runtime option, the specific-token factory from the trailing
// call. The mandate on generic singleFactory is satisfied by declaration,
// nothing collapses, and each consumption surface hands its slot back
// verbatim.
const someMaximalBagLeafTokenFactory = <
  S extends TypedSpecifierWithType<'instanceType'>,
>(
  specifier: S,
) =>
  getInjectionToken2<{
    singleFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => T;
    manyFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => T[];
    singleMetaFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => InjectionInstanceWithMeta<T>;
    manyMetaFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => InjectionInstanceWithMeta<T>[];
  }>({
    id: `some-maximal-bag-leaf-${specifier}`,
    speciality: specifier,
    cardinality: 'zero-or-many',
  })();

const someMaximalGenericBagToken = getInjectionToken2<{
  singleFactory: <T>(value: T) => T;
  manyFactory: <T>(value: T) => T[];
  singleMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>;
  manyMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>[];
}>({
  id: 'some-maximal-generic-bag-token',
  cardinality: 'zero-or-many',
})(someMaximalBagLeafTokenFactory);

// the many-factory survives, narrowing per call...
expectType<<T>(value: T) => T[]>(di.injectMany2(someMaximalGenericBagToken));
expectType<string[]>(
  di.injectMany2(someMaximalGenericBagToken)('some-string' as string),
);

// ...as does the many-meta-factory...
expectType<<T>(value: T) => InjectionInstanceWithMeta<T>[]>(
  di.injectManyWithMeta2(someMaximalGenericBagToken),
);
expectType<InjectionInstanceWithMeta<number>[]>(
  di.injectManyWithMeta2(someMaximalGenericBagToken)(42 as number),
);

// ...and the `.for()` factory comes back verbatim — a generic,
// specifier-narrowing factory.
expectType<typeof someMaximalBagLeafTokenFactory>(
  someMaximalGenericBagToken.for,
);

const someMaximalStringLeafToken = someMaximalGenericBagToken.for(
  someStringInstanceSpecifier,
);
const someMaximalNumberLeafToken = someMaximalGenericBagToken.for(
  someNumberInstanceSpecifier,
);

// each leaf's slots keep their generic, bounded by the specifier's declared
// instance type...
expectType<<T extends string>(value: T) => T[]>(
  di.injectMany2(someMaximalStringLeafToken),
);
expectType<<T extends number>(value: T) => T[]>(
  di.injectMany2(someMaximalNumberLeafToken),
);

// ...the generic still narrows per call, within the bound...
expectType<'some-value'[]>(
  di.injectMany2(someMaximalStringLeafToken)('some-value'),
);
expectType<InjectionInstanceWithMeta<42>[]>(
  di.injectManyWithMeta2(someMaximalNumberLeafToken)(42),
);

// ...and the wrong instance type is rejected.
expectError(di.injectMany2(someMaximalStringLeafToken)(42));
expectError(di.injectMany2(someMaximalNumberLeafToken)('some-value'));

// The same maximal shape at 'zero-or-one': the consumption slots are the
// maybe-shaped counterparts. Unlike the many surfaces, the maybe surfaces
// pin the specific-token-factory slot to undefined, so the abstract root is
// not directly consumable — consumption happens through its `.for()`
// leaves, which return the generic maybe shapes verbatim.
const someMaximalMaybeBagLeafTokenFactory = <
  S extends TypedSpecifierWithType<'instanceType'>,
>(
  specifier: S,
) =>
  getInjectionToken2<{
    singleFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => T;
    maybeFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => T | undefined;
    singleMetaFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => InjectionInstanceWithMeta<T>;
    maybeMetaFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => InjectionInstanceWithMeta<T> | undefined;
  }>({
    id: `some-maximal-maybe-bag-leaf-${specifier}`,
    speciality: specifier,
    cardinality: 'zero-or-one',
  })();

const someMaximalMaybeGenericBagToken = getInjectionToken2<{
  singleFactory: <T>(value: T) => T;
  maybeFactory: <T>(value: T) => T | undefined;
  singleMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>;
  maybeMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T> | undefined;
}>({
  id: 'some-maximal-maybe-generic-bag-token',
  cardinality: 'zero-or-one',
})(someMaximalMaybeBagLeafTokenFactory);

// the `.for()` factory comes back verbatim...
expectType<typeof someMaximalMaybeBagLeafTokenFactory>(
  someMaximalMaybeGenericBagToken.for,
);

// ...the abstract root is rejected by the maybe surfaces...
expectError(di.injectMaybe2(someMaximalMaybeGenericBagToken));
expectError(di.injectMaybeWithMeta2(someMaximalMaybeGenericBagToken));

// ...and a leaf hands the maybe-factory back with its generic bounded by
// the specifier's declared instance type, still narrowing per call...
const someMaximalMaybeStringLeafToken = someMaximalMaybeGenericBagToken.for(
  someStringInstanceSpecifier,
);

expectType<<T extends string>(value: T) => T | undefined>(
  di.injectMaybe2(someMaximalMaybeStringLeafToken),
);
expectType<'some-value' | undefined>(
  di.injectMaybe2(someMaximalMaybeStringLeafToken)('some-value'),
);

// ...as it does the maybe-shaped meta slot...
expectType<
  <T extends string>(value: T) => InjectionInstanceWithMeta<T> | undefined
>(di.injectMaybeWithMeta2(someMaximalMaybeStringLeafToken));
expectType<InjectionInstanceWithMeta<'some-value'> | undefined>(
  di.injectMaybeWithMeta2(someMaximalMaybeStringLeafToken)('some-value'),
);

// ...and the wrong instance type is rejected.
expectError(di.injectMaybe2(someMaximalMaybeStringLeafToken)(42));

// The same maximal shape at 'one': the single-consumption cardinality. Like
// the maybe surfaces, inject/injectWithMeta pin the specific-token-factory
// slot to undefined, so the abstract root is not directly consumable —
// consumption happens through its `.for()` leaves, which return the
// contract and the single-meta slot verbatim.
const someMaximalOneBagLeafTokenFactory = <
  S extends TypedSpecifierWithType<'instanceType'>,
>(
  specifier: S,
) =>
  getInjectionToken2<{
    singleFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => T;
    manyFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => T[];
    singleMetaFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => InjectionInstanceWithMeta<T>;
    manyMetaFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => InjectionInstanceWithMeta<T>[];
  }>({
    id: `some-maximal-one-bag-leaf-${specifier}`,
    speciality: specifier,
    cardinality: 'one',
  })();

const someMaximalOneGenericBagToken = getInjectionToken2<{
  singleFactory: <T>(value: T) => T;
  manyFactory: <T>(value: T) => T[];
  singleMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>;
  manyMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>[];
}>({
  id: 'some-maximal-one-generic-bag-token',
  cardinality: 'one',
})(someMaximalOneBagLeafTokenFactory);

// the `.for()` factory comes back verbatim...
expectType<typeof someMaximalOneBagLeafTokenFactory>(
  someMaximalOneGenericBagToken.for,
);

// ...the abstract root is rejected by the single surfaces...
expectError(di.inject2(someMaximalOneGenericBagToken));
expectError(di.injectWithMeta2(someMaximalOneGenericBagToken));

// ...and a leaf hands the contract factory back with its generic bounded
// by the specifier's declared instance type, still narrowing per call...
const someMaximalOneStringLeafToken = someMaximalOneGenericBagToken.for(
  someStringInstanceSpecifier,
);

expectType<<T extends string>(value: T) => T>(
  di.inject2(someMaximalOneStringLeafToken),
);
expectType<'some-value'>(
  di.inject2(someMaximalOneStringLeafToken)('some-value'),
);

// ...as it does the single-meta slot...
expectType<<T extends string>(value: T) => InjectionInstanceWithMeta<T>>(
  di.injectWithMeta2(someMaximalOneStringLeafToken),
);
expectType<InjectionInstanceWithMeta<'some-value'>>(
  di.injectWithMeta2(someMaximalOneStringLeafToken)('some-value'),
);

// ...and the wrong instance type is rejected.
expectError(di.inject2(someMaximalOneStringLeafToken)(42));

// The same maximal shape at 'one-or-many': the non-empty many cardinality.
// Its consumption slots take the non-empty tuple shapes, and — as with
// every many cardinality — the many surfaces accept the abstract root
// itself.
const someMaximalNonEmptyBagLeafTokenFactory = <
  S extends TypedSpecifierWithType<'instanceType'>,
>(
  specifier: S,
) =>
  getInjectionToken2<{
    singleFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => T;
    manyFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => [T, ...T[]];
    singleMetaFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => InjectionInstanceWithMeta<T>;
    manyMetaFactory: <T extends TypedSpecifierType<'instanceType', S>>(
      value: T,
    ) => [InjectionInstanceWithMeta<T>, ...InjectionInstanceWithMeta<T>[]];
  }>({
    id: `some-maximal-non-empty-bag-leaf-${specifier}`,
    speciality: specifier,
    cardinality: 'one-or-many',
  })();

const someMaximalNonEmptyGenericBagToken = getInjectionToken2<{
  singleFactory: <T>(value: T) => T;
  manyFactory: <T>(value: T) => [T, ...T[]];
  singleMetaFactory: <T>(value: T) => InjectionInstanceWithMeta<T>;
  manyMetaFactory: <T>(
    value: T,
  ) => [InjectionInstanceWithMeta<T>, ...InjectionInstanceWithMeta<T>[]];
}>({
  id: 'some-maximal-non-empty-generic-bag-token',
  cardinality: 'one-or-many',
})(someMaximalNonEmptyBagLeafTokenFactory);

// the non-empty many-factory survives on the abstract root itself,
// narrowing per call...
expectType<<T>(value: T) => [T, ...T[]]>(
  di.injectMany2(someMaximalNonEmptyGenericBagToken),
);
expectType<[string, ...string[]]>(
  di.injectMany2(someMaximalNonEmptyGenericBagToken)('some-string' as string),
);

// ...as does the non-empty meta slot...
expectType<
  <T>(
    value: T,
  ) => [InjectionInstanceWithMeta<T>, ...InjectionInstanceWithMeta<T>[]]
>(di.injectManyWithMeta2(someMaximalNonEmptyGenericBagToken));
expectType<
  [InjectionInstanceWithMeta<number>, ...InjectionInstanceWithMeta<number>[]]
>(di.injectManyWithMeta2(someMaximalNonEmptyGenericBagToken)(42 as number));

// ...and the `.for()` factory comes back verbatim, its leaves keeping the
// same shapes.
expectType<typeof someMaximalNonEmptyBagLeafTokenFactory>(
  someMaximalNonEmptyGenericBagToken.for,
);

const someMaximalNonEmptyNumberLeafToken =
  someMaximalNonEmptyGenericBagToken.for(someNumberInstanceSpecifier);
expectType<<T extends number>(value: T) => [T, ...T[]]>(
  di.injectMany2(someMaximalNonEmptyNumberLeafToken),
);
expectType<[42, ...42[]]>(
  di.injectMany2(someMaximalNonEmptyNumberLeafToken)(42),
);
expectType<
  <T extends number>(
    value: T,
  ) => [InjectionInstanceWithMeta<T>, ...InjectionInstanceWithMeta<T>[]]
>(di.injectManyWithMeta2(someMaximalNonEmptyNumberLeafToken));
expectError(di.injectMany2(someMaximalNonEmptyNumberLeafToken)('some-value'));

// Unknown keys are rejected — a typo cannot silently become a default...
expectError(
  (
    token: InjectionToken2<{
      singleFactory: () => string;
      cardinalty: 'one';
    }>,
  ) => token,
);

// ...and so are ill-typed slot values.
expectError(
  (
    token: InjectionToken2<{
      singleFactory: () => string;
      cardinality: 'once';
    }>,
  ) => token,
);

// An abstract token via the bag: a real `.for()` factory's type lands in the
// specificTokenFactory slot, making `.for` exist verbatim and the token
// abstract.
const someBagLeafTokenFactory = (specifier: string) =>
  getInjectionToken2<{ singleFactory: () => string }>({
    id: `some-bag-leaf-${specifier}`,
    speciality: specifier,
    cardinality: 'one',
  })();

const bagAbstractToken: InjectionToken2<{
  singleFactory: () => string;
  cardinality: 'one';
  specificTokenFactory: typeof someBagLeafTokenFactory;
}> = getInjectionToken2<{ singleFactory: () => string }>({
  id: 'some-bag-abstract-token',
  cardinality: 'one',
})(someBagLeafTokenFactory);

expectType<typeof someBagLeafTokenFactory>(bagAbstractToken.for);
expectError(di.inject(bagAbstractToken));
expectType<string>(di.inject(bagAbstractToken.for('some-specifier')));

// SpecificInjectionToken2's bag mirrors its own positional defaults — the
// omitted specificTokenFactory slot falls back to `undefined` (a concrete
// leaf), not InjectionToken2's wide `any`.
const someRealSpecificToken = getInjectionToken2<{ singleFactory: () => string }>({
  id: 'some-real-specific-token',
  speciality: 'some-speciality',
  cardinality: 'one',
})();

const positionallyAnnotatedSpecificToken: SpecificInjectionToken2<{ singleFactory: () => string }> = someRealSpecificToken;

expectType<SpecificInjectionToken2<{ singleFactory: () => string }>>(
  positionallyAnnotatedSpecificToken,
);

// Consumption gating accepts bag-annotated tokens.
getInjectable2({
  id: 'some-consumer-of-bag-annotated-token',
  consumptions: [bagAnnotatedManyToken],
  instantiate: di => () => {
    expectType<(x: number) => string[]>(di.injectMany(bagAnnotatedManyToken));
  },
});

// ======================================================================
// Identity of the injectable being instantiated: di.id / di.scopeIds / di.scopedId
// ======================================================================

const identityInjectable = getInjectable2({
  id: 'identity',
  instantiate: di => () => {
    expectType<string>(di.id);
    expectType<string[]>(di.scopeIds);
    expectType<string[]>(di.scopedId);

    return 'irrelevant';
  },
});

// the identity is on the di of an override too
di.override2(identityInjectable, di => () => {
  expectType<string>(di.id);
  expectType<string[]>(di.scopedId);

  return 'irrelevant';
});

// and on the wide di
declare const someWideDi: DiContainerForInjection2;

expectType<string>(someWideDi.id);
expectType<string[]>(someWideDi.scopeIds);
expectType<string[]>(someWideDi.scopedId);

// ======================================================================
// Global instantiation callbacks: di.addGlobalInstantiationCallback
// ======================================================================

import { GlobalInstantiationCallback } from '.';

// A callback is told the id and decides when to proceed, and adding one
// returns a disposer.
expectType<() => void>(
  di.addGlobalInstantiationCallback((id, proceed) => {
    expectType<string>(id);
    expectType<void>(proceed());
  }),
);

// The motivating case: wrapping a thrown error with the injectable's id.
di.addGlobalInstantiationCallback((id, proceed) => {
  try {
    proceed();
  } catch (error) {
    throw new Error(`while instantiating "${id}"`);
  }
});

// A callback can be declared as one of its own, and its proceed takes nothing:
// nothing can be handed in to replace the instance.
const someGlobalInstantiationCallback: GlobalInstantiationCallback = (
  id,
  proceed,
) => {
  expectType<() => void>(proceed);

  proceed();
};

di.addGlobalInstantiationCallback(someGlobalInstantiationCallback);

// A callback can be async, proceeding before its first await.
di.addGlobalInstantiationCallback(async (id, proceed) => {
  proceed();

  await Promise.resolve(id);
});

// What a callback returns is not handed on, so one returning anything but the
// promise of an async callback is refused: it could only be mistaken for a
// replacement of the instance.
expectError(
  di.addGlobalInstantiationCallback((id, proceed) => {
    proceed();

    return 'some-replacement';
  }),
);

// A callback is told nothing more than the id and proceed: neither the di nor
// the params, nor anything else.
expectError(
  di.addGlobalInstantiationCallback(
    (id: string, proceed: () => void, third: unknown) => proceed(),
  ),
);

// The callback is added on the container, not on the di handed to an instantiate.
getInjectable({
  id: 'some-non-adder',
  instantiate: instantiateDi => {
    expectError(
      instantiateDi.addGlobalInstantiationCallback(
        (id: string, proceed: () => void) => proceed(),
      ),
    );

    return 'irrelevant';
  },
});

// Nor on the di handed to the instantiate of an injectable2.
getInjectable2({
  id: 'some-non-adder-2',
  instantiate: instantiateDi => () => {
    expectError(
      instantiateDi.addGlobalInstantiationCallback(
        (id: string, proceed: () => void) => proceed(),
      ),
    );

    return 'irrelevant';
  },
});

// ======================================================================
// deregistrationCallbackToken type tests
// ======================================================================

// an injectable2 can be a callback for deregistration, and is told what is
// being deregistered, under which token, and its namespaced id
getInjectable2({
  id: 'some-deregistration-callback',

  instantiate: () => () => (injectable, injectionToken, namespacedId) => {
    expectType<string>(injectable.id);
    expectAssignable<object | undefined>(injectionToken);
    expectType<string>(namespacedId);
  },

  injectionToken: deregistrationCallbackToken,
});

// ---------------------------------------------------------------------------
// Tokens bound to scope
// ---------------------------------------------------------------------------

const someTokenBoundToScope = getInjectionToken2<{ singleFactory: () => string }>({
  id: "some-token-bound-to-scope",
  cardinality: "one",
  boundToScope: true,
})();

expectType<boolean | undefined>(someTokenBoundToScope.boundToScope);

// Binding is said with a boolean.
expectError(
  getInjectionToken2<{ singleFactory: () => string }>({
    id: "some-token-bound-to-scope-wrongly",
    cardinality: "one",
    boundToScope: "yes",
  })(),
);

// --- Mixins of the di ---
import { getDiMixin, type DiMixin, type DiMixinMember } from '.';

{
  const someMixin = getDiMixin({
    id: 'some-mixin',

    members: {
      // A member is given a di that injects anything, as the party it is read from.
      someMember: di => (alias: Injectable2<() => string>) => di.inject(alias)(),
    },
  });

  expectAssignable<DiMixin<{ someMember: DiMixinMember }>>(someMixin);

  // Only a container registers mixins.
  expectType<void>(createContainer('some-container').registerMixin(someMixin));

  // A member is a function of the di.
  expectError(getDiMixin({ id: 'some-mixin', members: { someMember: 'not-a-function' } }));

  // What is registered is a mixin.
  expectError(createContainer('some-container').registerMixin({ id: 'some-mixin' }));

  getInjectable2({
    id: 'some-injectable-that-would-register-a-mixin',

    instantiate: di => {
      // @ts-expect-error -- the di of an injectable does not register mixins.
      di.registerMixin(someMixin);

      return () => undefined;
    },
  });
}

// --- Typing the members of a mixin of one's own ---
import type * as OfInjectable from '.';

// The package that has the mixin declares its members on the di of an
// injecting party, and on the container's own di.
declare module '.' {
  interface ConsumptionDi<Cons extends OfInjectable.Consumption = never> {
    someInjectOfSomeMixin: <F extends OfInjectable.Factory>(
      alias: OfInjectable.Consumable<Cons> & OfInjectable.Alias2<F>,
    ) => F;
  }

  interface DiContainer {
    someInjectOfSomeMixin: <F extends OfInjectable.Factory>(
      alias: OfInjectable.Alias2<F>,
    ) => F;
  }
}

{
  const someDeclaredToken = getInjectionToken2<{ singleFactory: () => string }>({
    id: 'some-token-declared-for-a-mixin',
    cardinality: 'one',
  })();

  // Of a shape of its own: types tell tokens apart by shape alone.
  const someUndeclaredToken = getInjectionToken2<{
    singleFactory: () => { some: 'shape-of-undeclared' };
  }>({
    id: 'some-token-not-declared-for-a-mixin',
    cardinality: 'one',
  })();

  getInjectable2({
    id: 'some-injectable-reading-a-member-of-a-mixin',
    consumptions: [someDeclaredToken],

    instantiate: di => {
      // The member is there in the di of a v2 injectable, typed by what was declared.
      expectType<() => string>(di.someInjectOfSomeMixin(someDeclaredToken));

      // A token that was not declared as a consumption is refused, as for an inject.
      expectError(di.someInjectOfSomeMixin(someUndeclaredToken));

      return () => undefined;
    },
  });

  // The container's own di has the member too, and takes anything.
  const someContainer = createContainer('some-container');

  expectType<() => string>(someContainer.someInjectOfSomeMixin(someDeclaredToken));

  expectType<() => { some: 'shape-of-undeclared' }>(
    someContainer.someInjectOfSomeMixin(someUndeclaredToken),
  );

  // The di of a v1 injectable gets no members of mixins.
  getInjectable({
    id: 'some-v1-injectable-reading-a-member-of-a-mixin',

    instantiate: di => {
      expectError(di.someInjectOfSomeMixin(someDeclaredToken));

      return 'irrelevant';
    },
  });
}

// --- A specific token declares its cardinality ---
{
  type Format = { singleFactory: (some: number) => string };

  // Deprecated: made with no cardinality, the specific token takes its
  // general token's at runtime only.
  const someFamilyOfUndeclared = getInjectionToken2<Format>({
    id: 'some-family-of-undeclared',
    cardinality: 'zero-or-many',
  })((specifier: string) =>
    getInjectionToken2<Format>({ id: specifier, speciality: specifier })(),
  );

  const someFamilyOfSame = getInjectionToken2<Format>({
    id: 'some-family-of-same',
    cardinality: 'zero-or-many',
  })((specifier: string) =>
    getInjectionToken2<Format>({
      id: specifier,
      speciality: specifier,
      cardinality: 'zero-or-many',
    })(),
  );

  // A specific token may be of a cardinality of its own.
  const someFamilyOfOwn = getInjectionToken2<Format>({
    id: 'some-family-of-own',
    cardinality: 'zero-or-many',
  })((specifier: string) =>
    getInjectionToken2<Format>({
      id: specifier,
      speciality: specifier,
      cardinality: 'one',
    })(),
  );

  getInjectable2({
    id: 'some-injectable-of-specific-tokens',
    consumptions: [someFamilyOfUndeclared, someFamilyOfSame, someFamilyOfOwn],

    instantiate: di => {
      // No way to inject takes a specific token of no declared cardinality.
      expectError(di.inject(someFamilyOfUndeclared.for('some-specifier')));
      expectError(di.injectMaybe(someFamilyOfUndeclared.for('some-specifier')));
      expectError(di.injectMany(someFamilyOfUndeclared.for('some-specifier')));
      expectError(di.injectManyWithMeta(someFamilyOfUndeclared.for('some-specifier')));

      // Declared, it is injected as its cardinality says.
      expectType<(some: number) => string[]>(
        di.injectMany(someFamilyOfSame.for('some-specifier')),
      );

      expectType<(some: number) => string>(
        di.inject(someFamilyOfOwn.for('some-specifier')),
      );

      expectError(di.injectMany(someFamilyOfOwn.for('some-specifier')));

      return () => undefined;
    },
  });
}
