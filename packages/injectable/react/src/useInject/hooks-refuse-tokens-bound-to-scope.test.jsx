import React from 'react';
import { render } from '@testing-library/react';
import {
  createContainer,
  getInjectable2,
  getInjectionToken2,
} from '@ogre-tools/injectable';
import { DiContextProvider } from '../withInjectables/withInjectables';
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

// What rendering the component failed with. React tells of the failure in the
// console too, which is kept out of what the test prints.
const getRenderingError = (di, SomeComponent) => {
  const consoleErrorSpy = jest
    .spyOn(console, 'error')
    .mockImplementation(() => {});

  const onError = jest.fn();

  render(
    <ErrorBoundary onError={onError}>
      <DiContextProvider value={di}>
        <SomeComponent />
      </DiContextProvider>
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

    expect(getRenderingError(di, SomeComponent)).toBe(
      'Tried to inject "some-token" with a hook, but it is bound to scope, and a hook is in no scope. Inject it in an injectable registered in the scope, and inject that injectable with the hook.',
    );
  });

  it('useInject refuses the token, telling what to do instead', () => {
    const SomeComponent = () => <div>{useInject(someToken)}</div>;

    expect(getRenderingError(di, SomeComponent)).toBe(
      'Tried to inject "some-token" with a hook, but it is bound to scope, and a hook is in no scope. Inject it in an injectable registered in the scope, and inject that injectable with the hook.',
    );
  });

  it('useInject2 of an injectable that injects the token gets what is there for that injectable', () => {
    const someInjectable = getInjectable2({
      id: 'some-injectable',
      consumptions: [someToken],
      instantiate: di => () => di.inject(someToken)(),
    });

    di.register(someInjectable);

    const SomeComponent = () => (
      <div data-testid="value">{useInject2(someInjectable)()}</div>
    );

    const rendered = render(
      <DiContextProvider value={di}>
        <SomeComponent />
      </DiContextProvider>,
    );

    expect(rendered.getByTestId('value').textContent).toBe('some-instance');
  });
});
