import React from 'react';

import { expectAssignable, expectError, expectType } from 'tsd';
import {
  getComponentAndConsumptions,
  getInjectableComponent2,
  MaybeInstantiableComponent,
} from '../../index';
import {
  Consumption,
  ConsumptionDi,
  createContainer,
  getInjectionToken2,
  getTypedSpecifier,
  Injectable2,
  lifecycleEnum,
  SpecificInjectionToken2,
  TypedSpecifierType,
  TypedSpecifierWithType,
} from '@ogre-tools/injectable';

const someInjectionTokenUsingProps = getInjectionToken2<{
  singleFactory: () => React.ComponentType<{ someProp: string }>;
}>({
  cardinality: 'zero-or-many',
  id: 'irrelevant',
})();

const SomeFunctionalComponentNotUsingProps = () => <div>irrelevant</div>;

const SomeFunctionalComponentNotUsingPropsAsComponentType: React.ComponentType =
  () => <div>irrelevant</div>;

const SomeFunctionalComponentUsingProps = ({
  someProp,
}: {
  someProp: string;
}) => <div>irrelevant</div>;

const SomeFunctionalComponentUsingPropsAsComponentType: React.ComponentType<{
  someProp: string;
}> = ({ someProp }) => <div>irrelevant</div>;

class SomeClassComponentNotUsingProps extends React.Component {
  render() {
    return <div>irrelevant</div>;
  }
}

class SomeClassComponentUsingProps extends React.Component<{
  someProp: string;
}> {
  render() {
    return <div>irrelevant</div>;
  }
}

// given functional component not using props, typing is ok
const InjectableComponentNotUsingProps = getInjectableComponent2({
  id: 'irrelevant',
  Component: SomeFunctionalComponentNotUsingProps,
});
expectAssignable<React.ComponentType>(InjectableComponentNotUsingProps);

expectAssignable<Injectable2<() => React.ComponentType>>(
  InjectableComponentNotUsingProps,
);

// given injection token, and functional component not using props, typing is ok
const someInjectionTokenNotUsingProps = getInjectionToken2<{
  singleFactory: () => React.ComponentType;
}>({
  cardinality: 'zero-or-many',
  id: 'irrelevant',
})();

const InjectableComponentUsingInjectionToken = getInjectableComponent2({
  id: 'irrelevant',
  Component: SomeFunctionalComponentNotUsingPropsAsComponentType,
  injectionToken: someInjectionTokenNotUsingProps,
});

expectAssignable<React.ComponentType>(InjectableComponentUsingInjectionToken);

expectAssignable<Injectable2<() => React.ComponentType>>(
  InjectableComponentUsingInjectionToken,
);

// given a placeholder, typing is ok
const InjectableComponentUsingPlaceholder = getInjectableComponent2({
  id: 'irrelevant',
  Component: SomeFunctionalComponentNotUsingProps,
  PlaceholderComponent: () => <div>irrelevant</div>,
});

// given a null placeholder, typing is ok
const InjectableComponentUsingNullPlaceholder = getInjectableComponent2({
  id: 'irrelevant',
  Component: SomeFunctionalComponentUsingProps,
  PlaceholderComponent: () => null,
});

expectAssignable<React.ComponentType>(InjectableComponentUsingPlaceholder);

expectAssignable<Injectable2<() => React.ComponentType>>(
  InjectableComponentUsingPlaceholder,
);

// given a placeholder that uses props, typing is ok
const InjectableComponentUsingPlaceholderThatUsesProps =
  getInjectableComponent2({
    id: 'irrelevant',
    Component: SomeFunctionalComponentUsingProps,
    PlaceholderComponent: ({ someProp }) => <div>{someProp}</div>,
  });

expectAssignable<React.ComponentType<{ someProp: string }>>(
  InjectableComponentUsingPlaceholderThatUsesProps,
);

expectError(
  getInjectableComponent2({
    id: 'irrelevant',
    Component: SomeFunctionalComponentUsingProps,
    PlaceholderComponent: ({ someProp2 }) => <div>{someProp2}</div>,
  }),
);

// given causing a side-effect, typing is ok
const InjectableComponentCausingSideEffect = getInjectableComponent2({
  id: 'irrelevant',
  Component: SomeFunctionalComponentNotUsingProps,
  causesSideEffects: true,
});

expectAssignable<React.ComponentType>(InjectableComponentCausingSideEffect);

expectAssignable<Injectable2<() => React.ComponentType>>(
  InjectableComponentCausingSideEffect,
);

// given injection token, and functional component using props, typing is ok
const SomeInjectableComponentUsingInjectionToken = getInjectableComponent2({
  id: 'irrelevant',
  Component: SomeFunctionalComponentUsingPropsAsComponentType,
  injectionToken: someInjectionTokenUsingProps,
});

expectAssignable<React.ComponentType<{ someProp: string }>>(
  SomeInjectableComponentUsingInjectionToken,
);

expectAssignable<Injectable2<() => React.ComponentType<{ someProp: string }>>>(
  SomeInjectableComponentUsingInjectionToken,
);

const di = createContainer('irrelevant');
expectType<React.ComponentType<{ someProp: string }>>(
  di.inject(SomeInjectableComponentUsingInjectionToken),
);

// given injection token, and plain functional component using props, the token decides the type
const SomeInjectableComponentUsingInjectionTokenAndPlainComponent =
  getInjectableComponent2({
    id: 'irrelevant',
    Component: SomeFunctionalComponentUsingProps,
    injectionToken: someInjectionTokenUsingProps,
  });

expectType<React.ComponentType<{ someProp: string }>>(
  di.inject(SomeInjectableComponentUsingInjectionTokenAndPlainComponent),
);

// given injection token, and inline functional component, props are typed by the token
getInjectableComponent2({
  id: 'irrelevant',
  Component: ({ someProp }) => <div>{someProp.toUpperCase()}</div>,
  injectionToken: someInjectionTokenUsingProps,
});

expectError(
  getInjectableComponent2({
    id: 'irrelevant',
    Component: ({ someProp2 }) => <div>{someProp2}</div>,
    injectionToken: someInjectionTokenUsingProps,
  }),
);

// given injection token, and component with contradictory props, typing is not ok
const SomeFunctionalComponentUsingContradictoryPropsAsComponentType: React.ComponentType<{
  someProp: number;
}> = ({ someProp }) => <div>{someProp}</div>;

expectError(
  getInjectableComponent2({
    id: 'irrelevant',
    Component: SomeFunctionalComponentUsingContradictoryPropsAsComponentType,
    injectionToken: someInjectionTokenUsingProps,
  }),
);

// given injection token, and contradictory functional component using props, typing is not ok
const someInjectionTokenUsingContradictoryProps = getInjectionToken2<{
  singleFactory: () => React.ComponentType<{ someProp: number }>;
}>({
  cardinality: 'zero-or-many',
  id: 'irrelevant',
})();

expectError(
  getInjectableComponent2({
    id: 'irrelevant',
    Component: SomeFunctionalComponentUsingProps,
    injectionToken: someInjectionTokenUsingContradictoryProps,
  }),
);

// given non-sensical injection token, and functional component, typing is not ok
const someNonSensicalInjectionToken = getInjectionToken2<{
  singleFactory: () => 'some-non-component';
}>({
  cardinality: 'zero-or-many',
  id: 'irrelevant',
})();

expectError(
  getInjectableComponent2({
    id: 'irrelevant',
    Component: SomeFunctionalComponentNotUsingProps,
    injectionToken: someNonSensicalInjectionToken,
  }),
);

// given functional component using props, typing is ok
const SomeInjectableComponentUsingProps = getInjectableComponent2({
  id: 'irrelevant',
  Component: SomeFunctionalComponentUsingProps,
});

expectAssignable<React.ComponentType<{ someProp: string }>>(
  SomeInjectableComponentUsingProps,
);

expectAssignable<Injectable2<() => React.ComponentType<{ someProp: string }>>>(
  SomeInjectableComponentUsingProps,
);

// given class component not using props, typing is ok
const SomeClassInjectableComponentNotUsingProps = getInjectableComponent2({
  id: 'irrelevant',
  Component: SomeClassComponentNotUsingProps,
});

expectAssignable<React.ComponentType>(
  SomeClassInjectableComponentNotUsingProps,
);

expectAssignable<Injectable2<() => React.ComponentType>>(
  SomeClassInjectableComponentNotUsingProps,
);

// given class component using props, typing is ok
const SomeClassInjectableComponentUsingProps = getInjectableComponent2({
  id: 'irrelevant',
  Component: SomeClassComponentUsingProps,
});

expectAssignable<React.ComponentType<{ someProp: string }>>(
  SomeClassInjectableComponentUsingProps,
);

expectAssignable<Injectable2<() => React.ComponentType<{ someProp: string }>>>(
  SomeClassInjectableComponentUsingProps,
);

// given custom instantiate, typing is not ok
expectError(
  getInjectableComponent2({
    id: 'irrelevant',
    Component: SomeFunctionalComponentNotUsingProps,
    instantiate: () => ({ someProp: 'irrelevant' }),
  }),
);

// given custom lifecycle, typing is not ok
expectError(
  getInjectableComponent2({
    id: 'irrelevant',
    Component: SomeFunctionalComponentNotUsingProps,
    lifecycle: lifecycleEnum.transient,
  }),
);

// given scope, typing is not ok
expectError(
  getInjectableComponent2({
    id: 'irrelevant',
    Component: SomeFunctionalComponentNotUsingProps,
    scope: true,
  }),
);

// given decorable, typing is not ok
expectError(
  getInjectableComponent2({
    id: 'irrelevant',
    Component: SomeFunctionalComponentNotUsingProps,
    decorable: false,
  }),
);

// given injection token with typed specifier, and functional component using props, typing is ok
type SomeComponentSpecifierNarrowingFactory = <
  T extends TypedSpecifierWithType<'someSpecifier'>,
>(
  specifier: T,
) => SpecificInjectionToken2<{
  singleFactory: () => React.ComponentType<
    TypedSpecifierType<'someSpecifier', T>
  >;
  manyFactory: () => React.ComponentType<
    TypedSpecifierType<'someSpecifier', T>
  >[];
  // each specific component token is implemented by one component
  cardinality: 'one';
}>;

// The specifier-narrowing return type mentions T in ComponentType's
// invariant props position, so no implementation value can assign to it —
// the factory value is cast, honestly, since the runtime is parametric.
const someComponentSpecifierNarrowingFactory = ((
  specifier: TypedSpecifierWithType<'someSpecifier'>,
) =>
  getInjectionToken2<{
    singleFactory: () => React.ComponentType<unknown>;
    manyFactory: () => React.ComponentType<unknown>[];
  }>({
    id: `narrowed-${specifier}`,
    speciality: specifier,
    cardinality: 'one',
  })()) as SomeComponentSpecifierNarrowingFactory;

const someInjectionTokenWithTypedSpecifier = getInjectionToken2<{
  singleFactory: () => React.ComponentType<unknown>;
  manyFactory: () => React.ComponentType<unknown>[];
}>({
  id: 'irrelevant',
  cardinality: 'zero-or-many',
})(someComponentSpecifierNarrowingFactory);

const someTypedSpecifier = getTypedSpecifier<{
  someSpecifier: { someProp: 'some-type' };
}>()('irrelevant');

const SomeInjectableComponentForTypedSpecifier = getInjectableComponent2({
  id: 'irrelevant',
  Component: props => {
    expectType<{ someProp: 'some-type' }>(props);

    return <div>irrelevant</div>;
  },

  injectionToken: someInjectionTokenWithTypedSpecifier.for(someTypedSpecifier),
});

expectAssignable<React.ComponentType<{ someProp: 'some-type' }>>(
  SomeInjectableComponentForTypedSpecifier,
);

expectAssignable<
  Injectable2<() => React.ComponentType<{ someProp: 'some-type' }>>
>(SomeInjectableComponentForTypedSpecifier);

expectType<React.ComponentType<{ someProp: 'some-type' }>>(
  di.inject(someInjectionTokenWithTypedSpecifier.for(someTypedSpecifier)),
);

const SomeGenericInjectableComponent = getInjectableComponent2({
  id: 'some-generic',

  Component: <T extends { someOtherProp: unknown }>({
    someProp,
    someOtherProp,
  }: {
    someProp: T;
    someOtherProp: T['someOtherProp'];
  }) => <div />,
});

expectError(
  <SomeGenericInjectableComponent
    someProp={{ someOtherProp: 42 }}
    someOtherProp="some-string"
  />,
);

const SomeGenericComponent = <T extends { someOtherProp: unknown }>({
  someProp,
  someOtherProp,
}: {
  someProp: T;
  someOtherProp: T['someOtherProp'];
}) => <div />;

expectError(
  <SomeGenericComponent
    someProp={{ someOtherProp: 42 }}
    someOtherProp="some-string"
  />,
);

// A component that declares consumptions is given its own `di` as a prop,
// narrowed to what it declared.
const someConsumedToken = getInjectionToken2<{
  singleFactory: () => string;
}>({
  id: 'some-consumed-token',
  cardinality: 'one',
  boundToScope: true,
})();

const someTokenNotConsumed = getInjectionToken2<{
  singleFactory: () => number;
}>({
  id: 'some-token-not-consumed',
  cardinality: 'one',
})();

// Unannotated, the prop is typed from the consumptions.
const SomeComponentWithDi = getInjectableComponent2({
  id: 'some-component-with-di',
  consumptions: [someConsumedToken],

  Component: ({ di }) => {
    expectType<string>(di.inject(someConsumedToken)());
    expectError(di.inject(someTokenNotConsumed));

    return <div />;
  },
});

// Whoever renders the component does not give the `di`.
expectAssignable<React.ReactElement>(<SomeComponentWithDi />);

// With props of its own, the component annotates them, the `di` among them.
const SomeComponentWithDiAndProps = getInjectableComponent2({
  id: 'some-component-with-di-and-props',
  consumptions: [someConsumedToken],

  Component: ({
    di,
    someProp,
  }: {
    di: ConsumptionDi<typeof someConsumedToken>;
    someProp: string;
  }) => <div>{di.inject(someConsumedToken)() + someProp}</div>,
});

expectAssignable<React.ReactElement>(
  <SomeComponentWithDiAndProps someProp="some-string" />,
);

expectError(<SomeComponentWithDiAndProps />);
expectError(<SomeComponentWithDiAndProps someProp={42} />);

// A component that declares consumptions need not take the `di`.
const SomeComponentNotTakingDi = getInjectableComponent2({
  id: 'some-component-not-taking-di',
  consumptions: [someConsumedToken],
  Component: ({ someProp }: { someProp: string }) => <div>{someProp}</div>,
});

expectAssignable<React.ReactElement>(
  <SomeComponentNotTakingDi someProp="some-string" />,
);

expectError(<SomeComponentNotTakingDi />);

// Given a token, the token decides the props, and the `di` comes on top.
const someComponentToken = getInjectionToken2<{
  singleFactory: () => React.ComponentType<{ someProp: string }>;
}>({
  id: 'some-component-token',
  cardinality: 'zero-or-many',
})();

const SomeComponentWithDiAndToken = getInjectableComponent2({
  id: 'some-component-with-di-and-token',
  consumptions: [someConsumedToken],
  injectionToken: someComponentToken,

  Component: ({ di, someProp }) => {
    expectType<string>(someProp);
    expectType<string>(di.inject(someConsumedToken)());

    return <div />;
  },
});

expectAssignable<React.ReactElement>(
  <SomeComponentWithDiAndToken someProp="some-string" />,
);

expectError(<SomeComponentWithDiAndToken />);

// A bunch factory takes its component plain, or as an instantiable component:
// an object of the consumptions and the component, which is then given its
// `di`. The factory makes the injectable component, rendering the component
// inside one of its own.
type SomeItemProps = { someId: string; someData: number };

const getSomeInjectableComponentOfItem = <
  const Cons extends Consumption = never,
>(
  given: MaybeInstantiableComponent<SomeItemProps, Cons>,
) => {
  const { Component, consumptions } = getComponentAndConsumptions(given);

  return getInjectableComponent2({
    id: 'some-component-of-item',
    consumptions,

    Component: ({
      someItem,
      di,
    }: {
      someItem: string;
      di?: ConsumptionDi<Cons>;
    }) => <Component someId={someItem} someData={42} di={di} />,
  });
};

// Plain.
const SomeComponentOfPlainItem = getSomeInjectableComponentOfItem(
  ({ someId }: SomeItemProps) => <div>{someId}</div>,
);

expectAssignable<React.ReactElement>(
  <SomeComponentOfPlainItem someItem="some-item" />,
);

// Instantiable: the props and the `di` are typed without annotation.
const SomeComponentOfInstantiableItem = getSomeInjectableComponentOfItem({
  consumptions: [someConsumedToken],

  Component: ({ di, someId, someData }) => {
    expectType<string>(someId);
    expectType<number>(someData);
    expectType<string>(di.inject(someConsumedToken)());
    expectError(di.inject(someTokenNotConsumed));

    return <div />;
  },
});

expectAssignable<React.ReactElement>(
  <SomeComponentOfInstantiableItem someItem="some-item" />,
);

expectError(<SomeComponentOfInstantiableItem />);

// Instantiable with no consumptions: the `di` is given, and injects no tokens.
getSomeInjectableComponentOfItem({
  Component: ({ di }) => {
    expectType<string>(di.id);
    expectError(di.inject(someConsumedToken));

    return <div />;
  },
});

// The members of mixins are there in the `di` prop, as in the `di` of any v2
// injectable: the package that has a mixin declares them on `ConsumptionDi`.
declare module '@ogre-tools/injectable' {
  interface ConsumptionDi<
    Cons extends import('@ogre-tools/injectable').Consumption = never,
  > {
    someInjectOfSomeMixin: <F extends (...args: any[]) => any>(
      alias: import('@ogre-tools/injectable').Consumable<Cons> &
        import('@ogre-tools/injectable').Alias2<F>,
    ) => F;
  }
}

getInjectableComponent2({
  id: 'some-component-reading-a-member-of-a-mixin',
  consumptions: [someConsumedToken],

  Component: ({ di }) => {
    expectType<() => string>(di.someInjectOfSomeMixin(someConsumedToken));

    // A token that was not declared as a consumption is refused, as for an inject.
    expectError(di.someInjectOfSomeMixin(someTokenNotConsumed));

    return <div />;
  },
});

// Annotated, the prop has the members too.
getInjectableComponent2({
  id: 'some-component-with-props-reading-a-member-of-a-mixin',
  consumptions: [someConsumedToken],

  Component: ({
    di,
    someProp,
  }: {
    di: ConsumptionDi<typeof someConsumedToken>;
    someProp: string;
  }) => <div>{di.someInjectOfSomeMixin(someConsumedToken)() + someProp}</div>,
});
