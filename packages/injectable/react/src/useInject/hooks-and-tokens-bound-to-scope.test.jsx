import React, { createRef } from 'react';
import { render } from '@testing-library/react';
import {
  createContainer,
  getInjectable2,
  getInjectionToken2,
} from '@ogre-tools/injectable';
import { DiContextProvider } from '../withInjectables/withInjectables';
import { getInjectableComponent2 } from '../getInjectableComponent/getInjectableComponent2';
import { useInject } from './useInject';
import { useInject2 } from './useInject2';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    this.props.onError(error.message);
  }

  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

// What rendering failed with. React tells of the failure in the console too,
// which is kept out of what the test prints.
const getRenderingError = (di, element) => {
  const consoleErrorSpy = jest
    .spyOn(console, 'error')
    .mockImplementation(() => {});

  const onError = jest.fn();

  render(
    <ErrorBoundary onError={onError}>
      <DiContextProvider value={di}>{element}</DiContextProvider>
    </ErrorBoundary>,
  );

  consoleErrorSpy.mockRestore();

  return onError.mock.calls[0]?.[0];
};

const getRenderedText = (di, element) =>
  render(<DiContextProvider value={di}>{element}</DiContextProvider>).container
    .textContent;

describe('hooks, given a token bound to scope that two scopes beside each other contribute to', () => {
  let di;
  let someToken;
  let someOtherToken;
  let registerInScope;

  // A plain component, written by whoever, injecting the token with the hook.
  const SomePlainComponent = () => <span>{useInject2(someToken)()}</span>;

  const getComponentInjectingWithHook = (id, consumptions) =>
    getInjectableComponent2({
      id,
      consumptions,

      Component: ({ children }) => (
        <div>
          {id}: {useInject2(someToken)()}
          {children}
        </div>
      ),
    });

  beforeEach(() => {
    di = createContainer('some-container');

    someToken = getInjectionToken2({
      id: 'some-token',
      cardinality: 'one',
      boundToScope: true,
    })();

    someOtherToken = getInjectionToken2({
      id: 'some-other-token',
      cardinality: 'zero-or-one',
      boundToScope: true,
    })();

    const getScope = id =>
      getInjectable2({
        id,

        instantiate: di => () => {
          di.register(
            getInjectable2({
              id: 'some-contribution',
              instantiate: () => () => `instance-of-${id}`,
              injectionToken: someToken,
            }),
          );

          return di.register;
        },
      });

    const someScope = getScope('some-scope');
    const someScopeBeside = getScope('some-scope-beside');

    di.register(someScope, someScopeBeside);

    registerInScope = {
      scope: di.inject(someScope),
      scopeBeside: di.inject(someScopeBeside),
    };
  });

  describe('given an injectable component in each scope that declares the token as a consumption', () => {
    let SomeComponent;
    let SomeComponentBeside;

    beforeEach(() => {
      SomeComponent = getComponentInjectingWithHook('some-component', [
        someToken,
      ]);

      SomeComponentBeside = getComponentInjectingWithHook(
        'some-component-beside',
        [someToken],
      );

      registerInScope.scope(SomeComponent);
      registerInScope.scopeBeside(SomeComponentBeside);
    });

    it('useInject2 in each gets what is there for the scope of the component', () => {
      const text = getRenderedText(
        di,
        <>
          <SomeComponent />
          <SomeComponentBeside />
        </>,
      );

      expect(text).toBe(
        'some-component: instance-of-some-scopesome-component-beside: instance-of-some-scope-beside',
      );
    });

    it('useInject2 in a plain component under one gets what is there for that component', () => {
      const text = getRenderedText(
        di,
        <SomeComponentBeside>
          <SomePlainComponent />
        </SomeComponentBeside>,
      );

      expect(text).toBe(
        'some-component-beside: instance-of-some-scope-besideinstance-of-some-scope-beside',
      );
    });

    it('useInject2 in one under the other gets what is there for the nearest', () => {
      const text = getRenderedText(
        di,
        <SomeComponentBeside>
          <SomeComponent>
            <SomePlainComponent />
          </SomeComponent>
        </SomeComponentBeside>,
      );

      expect(text).toBe(
        'some-component-beside: instance-of-some-scope-besidesome-component: instance-of-some-scopeinstance-of-some-scope',
      );
    });

    it('useInject2 of a token not bound to scope still injects from the container, declared or not', () => {
      const someTokenNotBound = getInjectionToken2({
        id: 'some-token-not-bound',
        cardinality: 'one',
      })();

      di.register(
        getInjectable2({
          id: 'some-injectable',
          instantiate: () => () => 'some-instance-of-container',
          injectionToken: someTokenNotBound,
        }),
      );

      const SomeOtherPlainComponent = () => (
        <span>{useInject2(someTokenNotBound)()}</span>
      );

      const text = getRenderedText(
        di,
        <SomeComponent>
          <SomeOtherPlainComponent />
        </SomeComponent>,
      );

      expect(text).toBe(
        'some-component: instance-of-some-scopesome-instance-of-container',
      );
    });

    it('a ref given to the component reaches what it renders', () => {
      const SomeComponentWithRef = getInjectableComponent2({
        id: 'some-component-with-ref',
        consumptions: [someToken],
        Component: ({ ref }) => <div ref={ref}>{useInject2(someToken)()}</div>,
      });

      registerInScope.scope(SomeComponentWithRef);

      const ref = createRef();

      render(
        <DiContextProvider value={di}>
          <SomeComponentWithRef ref={ref} />
        </DiContextProvider>,
      );

      expect(ref.current.textContent).toBe('instance-of-some-scope');
    });
  });

  it('given an injectable component that declares only another token bound to scope, useInject2 is refused as an inject of the component not declared', () => {
    const SomeComponent = getComponentInjectingWithHook('some-component', [
      someOtherToken,
    ]);

    registerInScope.scope(SomeComponent);

    expect(getRenderingError(di, <SomeComponent />)).toBe(
      'Tried to inject "some-token" from "some-scope:some-component", but it is not a declared consumption.',
    );
  });

  it('given an injectable component that declares no consumptions, useInject2 is refused, telling what to do', () => {
    const SomeComponent = getComponentInjectingWithHook(
      'some-component',
      undefined,
    );

    registerInScope.scope(SomeComponent);

    expect(getRenderingError(di, <SomeComponent />)).toBe(
      'Tried to inject "some-token" with a hook, but it is bound to scope, and the hook is not under an injectable component that declares a token bound to scope as a consumption. Declare "some-token" in the "consumptions" of the injectable component the hook is used in.',
    );
  });

  it('given no injectable component, useInject2 is refused, telling what to do', () => {
    expect(getRenderingError(di, <SomePlainComponent />)).toBe(
      'Tried to inject "some-token" with a hook, but it is bound to scope, and the hook is not under an injectable component that declares a token bound to scope as a consumption. Declare "some-token" in the "consumptions" of the injectable component the hook is used in.',
    );
  });

  it('useInject refuses the token, telling what to do instead', () => {
    const SomeComponent = getInjectableComponent2({
      id: 'some-component',
      consumptions: [someToken],
      Component: () => <div>{useInject(someToken)}</div>,
    });

    registerInScope.scope(SomeComponent);

    expect(getRenderingError(di, <SomeComponent />)).toBe(
      'Tried to inject "some-token" with a hook, but it is bound to scope, and this hook is in no scope. Use useInject2 in an injectable component that declares "some-token" in its "consumptions".',
    );
  });

  it('useInject2 of an injectable that injects the token gets what is there for that injectable', () => {
    const someInjectable = getInjectable2({
      id: 'some-injectable',
      consumptions: [someToken],
      instantiate: di => () => di.inject(someToken)(),
    });

    registerInScope.scope(someInjectable);

    const SomeComponent = () => <div>{useInject2(someInjectable)()}</div>;

    expect(getRenderedText(di, <SomeComponent />)).toBe(
      'instance-of-some-scope',
    );
  });
});
