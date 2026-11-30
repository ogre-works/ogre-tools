import React, { forwardRef, memo } from 'react';
import { render } from '@testing-library/react';
import {
  createContainer,
  getInjectable2,
  getInjectionToken2,
} from '@ogre-tools/injectable';
import { DiContextProvider } from '../withInjectables/withInjectables';
import { getInjectableComponent2 } from '../getInjectableComponent/getInjectableComponent2';
import {
  getComponentAndConsumptions,
  getComponentForRegistration,
  isInstantiableComponent,
} from './instantiableComponent';

describe('a component given plain or as an instantiable component', () => {
  describe('telling which it is', () => {
    it('an object of a component and its consumptions is an instantiable component', () => {
      expect(
        isInstantiableComponent({ consumptions: [], Component: () => null }),
      ).toBe(true);
    });

    it('an object of only a component is an instantiable component', () => {
      expect(isInstantiableComponent({ Component: () => null })).toBe(true);
    });

    it('a function component is not', () => {
      expect(isInstantiableComponent(() => null)).toBe(false);
    });

    it('a class component is not', () => {
      class SomeComponent extends React.Component {}

      expect(isInstantiableComponent(SomeComponent)).toBe(false);
    });

    it('a memoized component is not', () => {
      expect(isInstantiableComponent(memo(() => null))).toBe(false);
    });

    it('a component forwarding its ref is not', () => {
      expect(isInstantiableComponent(forwardRef(() => null))).toBe(false);
    });

    it('nothing is not', () => {
      expect(isInstantiableComponent(undefined)).toBe(false);
    });
  });

  // A factory as a bunch factory has: it is given a component either way, and
  // renders it inside a component of its own, in an injectable component.
  describe('given a factory making an injectable component that renders the component it is given inside its own', () => {
    let di;
    let someToken;
    let getSomeInjectableComponent;

    beforeEach(() => {
      di = createContainer('some-container');

      someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
      })();

      di.register(
        getInjectable2({
          id: 'some-injectable',
          instantiate: () => () => 'some-instance',
          injectionToken: someToken,
        }),
      );

      getSomeInjectableComponent = given => {
        const { Component, consumptions } = getComponentAndConsumptions(given);

        const SomeInjectableComponent = getInjectableComponent2({
          id: 'some-component',
          consumptions,

          Component: ({ di, someProp }) => (
            <div>
              <Component someProp={`${someProp} of the factory`} di={di} />
            </div>
          ),
        });

        di.register(SomeInjectableComponent);

        return SomeInjectableComponent;
      };
    });

    const getRenderedText = element =>
      render(<DiContextProvider value={di}>{element}</DiContextProvider>)
        .container.textContent;

    it('a plain component is rendered with the props of the factory, and no di', () => {
      const SomeInjectableComponent = getSomeInjectableComponent(
        ({ someProp, di }) =>
          `${someProp}, ${di === undefined ? 'no' : 'a'} di`,
      );

      expect(
        getRenderedText(<SomeInjectableComponent someProp="some-prop" />),
      ).toBe('some-prop of the factory, no di');
    });

    it('an instantiable component injects what it declared through the di of the injectable component', () => {
      const SomeInjectableComponent = getSomeInjectableComponent({
        consumptions: [someToken],

        Component: ({ someProp, di }) =>
          `${someProp}, ${di.inject(someToken)()}`,
      });

      expect(
        getRenderedText(<SomeInjectableComponent someProp="some-prop" />),
      ).toBe('some-prop of the factory, some-instance');
    });

    it('an instantiable component declaring no consumptions is given the di as well', () => {
      const SomeInjectableComponent = getSomeInjectableComponent({
        Component: ({ di }) => di.id,
      });

      expect(
        getRenderedText(<SomeInjectableComponent someProp="some-prop" />),
      ).toBe('some-component');
    });

    it('an instantiable component is refused a token it did not declare', () => {
      const SomeInjectableComponent = getSomeInjectableComponent({
        consumptions: [],

        Component: ({ di }) => {
          try {
            return di.inject(someToken)();
          } catch (error) {
            return error.message;
          }
        },
      });

      expect(
        getRenderedText(<SomeInjectableComponent someProp="some-prop" />),
      ).toBe(
        'Tried to inject "some-token" from "some-component", but it is not a declared consumption.',
      );
    });
  });

  // A factory as a bunch factory has, of the other kind: it hands the
  // component on as a value, from an injectable of its own.
  describe('given a factory making an injectable that hands on the component it is given', () => {
    let di;
    let someToken;
    let getSomeItem;

    beforeEach(() => {
      di = createContainer('some-container');

      someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
      })();

      di.register(
        getInjectable2({
          id: 'some-injectable',
          instantiate: () => () => 'some-instance',
          injectionToken: someToken,
        }),
      );

      getSomeItem = given => {
        const component = getComponentForRegistration('some-component', given);

        const someItemInjectable = getInjectable2({
          id: 'some-item',

          instantiate: di => {
            const item = { Component: component.componentFor(di) };

            return () => item;
          },
        });

        di.register(someItemInjectable, ...component.injectables);

        return di.inject(someItemInjectable);
      };
    });

    const getRenderedText = element =>
      render(<DiContextProvider value={di}>{element}</DiContextProvider>)
        .container.textContent;

    it('a plain component is handed on as it is', () => {
      const SomeComponent = ({ someProp }) => someProp;

      expect(getSomeItem(SomeComponent).Component).toBe(SomeComponent);
    });

    it('a plain component needs nothing registered beside the injectable', () => {
      expect(
        getComponentForRegistration('some-component', () => null).injectables,
      ).toEqual([]);
    });

    it('an instantiable component is handed on so that it injects what it declared, and gets its props', () => {
      const { Component } = getSomeItem({
        consumptions: [someToken],

        Component: ({ di, someProp }) =>
          `${someProp}, ${di.inject(someToken)()}`,
      });

      expect(getRenderedText(<Component someProp="some-prop" />)).toBe(
        'some-prop, some-instance',
      );
    });

    it('an instantiable component is handed on as the same component each time', () => {
      const given = { consumptions: [], Component: () => null };
      const component = getComponentForRegistration('some-component', given);

      const someItemInjectable = getInjectable2({
        id: 'some-item',
        instantiate: di => () => component.componentFor(di),
      });

      di.register(someItemInjectable, ...component.injectables);

      expect(di.inject(someItemInjectable)).toBe(di.inject(someItemInjectable));
    });
  });
});
