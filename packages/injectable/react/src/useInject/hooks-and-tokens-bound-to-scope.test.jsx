import React from 'react';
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

describe('hooks, given a token bound to scope with a contribution of the container', () => {
  let di;
  let someToken;

  beforeEach(() => {
    di = createContainer('some-container');

    someToken = getInjectionToken2({
      id: 'some-token',
      cardinality: 'one',
      boundToScope: true,
    })();

    di.register(
      getInjectable2({
        id: 'some-contribution',
        instantiate: () => () => 'some-instance',
        injectionToken: someToken,
      }),
    );
  });

  it('useInject2 refuses the token, telling what to do instead', () => {
    const SomeComponent = () => <div>{useInject2(someToken)()}</div>;

    expect(getRenderingError(di, <SomeComponent />)).toBe(
      'Tried to inject "some-token" with a hook, but it is bound to scope, and a hook is in no scope. Declare "some-token" in the "consumptions" of an injectable component, and inject it through the "di" the component is given as a prop.',
    );
  });

  it('useInject refuses the token, telling what to do instead', () => {
    const SomeComponent = () => <div>{useInject(someToken)}</div>;

    expect(getRenderingError(di, <SomeComponent />)).toBe(
      'Tried to inject "some-token" with a hook, but it is bound to scope, and a hook is in no scope. Declare "some-token" in the "consumptions" of an injectable component, and inject it through the "di" the component is given as a prop.',
    );
  });

  it('useInject2 refuses the token under an injectable component that declares it, too', () => {
    const SomePlainComponent = () => <div>{useInject2(someToken)()}</div>;

    const SomeComponent = getInjectableComponent2({
      id: 'some-component',
      consumptions: [someToken],
      Component: () => <SomePlainComponent />,
    });

    di.register(SomeComponent);

    expect(getRenderingError(di, <SomeComponent />)).toBe(
      'Tried to inject "some-token" with a hook, but it is bound to scope, and a hook is in no scope. Declare "some-token" in the "consumptions" of an injectable component, and inject it through the "di" the component is given as a prop.',
    );
  });
});
