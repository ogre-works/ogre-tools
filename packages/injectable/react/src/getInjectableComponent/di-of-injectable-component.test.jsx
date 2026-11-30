import asyncFn from '@async-fn/jest';
import React from 'react';
import { act, render } from '@testing-library/react';
import {
  createContainer,
  getDiMixin,
  getInjectable2,
  getInjectionToken2,
} from '@ogre-tools/injectable';
import { DiContextProvider } from '../withInjectables/withInjectables';
import { getInjectableComponent2 } from './getInjectableComponent2';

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

describe('the di of an injectable component', () => {
  let di;

  beforeEach(() => {
    di = createContainer('some-container');
  });

  describe('given a token with a contribution', () => {
    let someToken;

    beforeEach(() => {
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
    });

    it('a component that declares the token as a consumption injects it through the di it is given as a prop', () => {
      const SomeComponent = getInjectableComponent2({
        id: 'some-component',
        consumptions: [someToken],
        Component: ({ di }) => <div>{di.inject(someToken)()}</div>,
      });

      di.register(SomeComponent);

      expect(getRenderedText(di, <SomeComponent />)).toBe('some-instance');
    });

    it('the component still gets the props it is rendered with', () => {
      const SomeComponent = getInjectableComponent2({
        id: 'some-component',
        consumptions: [someToken],

        Component: ({ di, someProp }) => (
          <div>
            {di.inject(someToken)()}, {someProp}
          </div>
        ),
      });

      di.register(SomeComponent);

      expect(getRenderedText(di, <SomeComponent someProp="some-prop" />)).toBe(
        'some-instance, some-prop',
      );
    });

    it('a di given by whoever renders the component does not reach it', () => {
      const SomeComponent = getInjectableComponent2({
        id: 'some-component',
        consumptions: [someToken],
        Component: ({ di }) => <div>{di.inject(someToken)()}</div>,
      });

      di.register(SomeComponent);

      const someOtherDi = { inject: () => () => 'some-other-instance' };

      expect(getRenderedText(di, <SomeComponent di={someOtherDi} />)).toBe(
        'some-instance',
      );
    });

    it('the di is the same for every render of the component', () => {
      const dis = new Set();

      const SomeComponent = getInjectableComponent2({
        id: 'some-component',
        consumptions: [someToken],

        Component: ({ di }) => {
          dis.add(di);

          return null;
        },
      });

      di.register(SomeComponent);

      const rendered = render(
        <DiContextProvider value={di}>
          <SomeComponent />
          <SomeComponent />
        </DiContextProvider>,
      );

      rendered.rerender(
        <DiContextProvider value={di}>
          <SomeComponent />
          <SomeComponent />
        </DiContextProvider>,
      );

      expect(dis.size).toBe(1);
    });

    it('a component that declares another token is refused the token, as an inject of the component not declared', () => {
      const someOtherToken = getInjectionToken2({
        id: 'some-other-token',
        cardinality: 'zero-or-one',
      })();

      const SomeComponent = getInjectableComponent2({
        id: 'some-component',
        consumptions: [someOtherToken],
        Component: ({ di }) => <div>{di.inject(someToken)()}</div>,
      });

      di.register(SomeComponent);

      expect(getRenderingError(di, <SomeComponent />)).toBe(
        'Tried to inject "some-token" from "some-component", but it is not a declared consumption.',
      );
    });

    it('a component that declares no consumptions is given no di', () => {
      const SomeComponent = getInjectableComponent2({
        id: 'some-component',
        Component: props => <div>{'di' in props ? 'some-di' : 'no-di'}</div>,
      });

      di.register(SomeComponent);

      expect(getRenderedText(di, <SomeComponent />)).toBe('no-di');
    });

    it('a component that declares that it consumes no tokens injects an injectable through the di', () => {
      const someInjectable = getInjectable2({
        id: 'some-other-injectable',
        instantiate: () => () => 'some-other-instance',
      });

      const SomeComponent = getInjectableComponent2({
        id: 'some-component',
        consumptions: [],
        Component: ({ di }) => <div>{di.inject(someInjectable)()}</div>,
      });

      di.register(someInjectable, SomeComponent);

      expect(getRenderedText(di, <SomeComponent />)).toBe(
        'some-other-instance',
      );
    });

    it('a promise injected through the di is read with the use of React, the placeholder showing meanwhile', async () => {
      const instantiateMock = asyncFn();

      const someAsyncInjectable = getInjectable2({
        id: 'some-async-injectable',
        instantiate: () => instantiateMock,
      });

      const SomeComponent = getInjectableComponent2({
        id: 'some-component',
        consumptions: [],
        PlaceholderComponent: () => <div>some-placeholder</div>,

        Component: ({ di }) => (
          <div>{React.use(di.inject(someAsyncInjectable)())}</div>
        ),
      });

      di.register(someAsyncInjectable, SomeComponent);

      let rendered;

      // Awaited, as React wants of a render that suspends on a promise it
      // is to resume from.
      await act(async () => {
        rendered = render(
          <DiContextProvider value={di}>
            <SomeComponent />
          </DiContextProvider>,
        );
      });

      const whileSuspended = rendered.container.textContent;

      await act(async () => {
        await instantiateMock.resolve('some-resolved-instance');
      });

      expect({
        whileSuspended,
        whenResolved: rendered.container.textContent,
      }).toEqual({
        whileSuspended: 'some-placeholder',
        whenResolved: 'some-resolved-instance',
      });
    });

    it('a component with a placeholder is given the di as well', () => {
      const SomeComponent = getInjectableComponent2({
        id: 'some-component',
        consumptions: [someToken],
        PlaceholderComponent: () => <div>some-placeholder</div>,
        Component: ({ di }) => <div>{di.inject(someToken)()}</div>,
      });

      di.register(SomeComponent);

      expect(getRenderedText(di, <SomeComponent />)).toBe('some-instance');
    });
  });

  describe('given a token bound to scope that two scopes beside each other contribute to, and a component in each injecting it through its di', () => {
    let SomeComponent;
    let SomeComponentBeside;

    beforeEach(() => {
      const someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
        boundToScope: true,
      })();

      const getComponent = id =>
        getInjectableComponent2({
          id,
          consumptions: [someToken],

          Component: ({ di, children }) => (
            <div>
              {id}: {di.inject(someToken)()}
              {children}
            </div>
          ),
        });

      const getScope = (id, Component) =>
        getInjectable2({
          id,

          instantiate: di => () => {
            di.register(
              getInjectable2({
                id: 'some-contribution',
                instantiate: () => () => `instance-of-${id}`,
                injectionToken: someToken,
              }),

              Component,
            );
          },
        });

      SomeComponent = getComponent('some-component');
      SomeComponentBeside = getComponent('some-component-beside');

      const someScope = getScope('some-scope', SomeComponent);

      const someScopeBeside = getScope(
        'some-scope-beside',
        SomeComponentBeside,
      );

      di.register(someScope, someScopeBeside);
      di.inject(someScope);
      di.inject(someScopeBeside);
    });

    it('each gets what is there for its own scope', () => {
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

    it('rendered under the other, each still gets what is there for its own scope', () => {
      const text = getRenderedText(
        di,
        <SomeComponentBeside>
          <SomeComponent />
        </SomeComponentBeside>,
      );

      expect(text).toBe(
        'some-component-beside: instance-of-some-scope-besidesome-component: instance-of-some-scope',
      );
    });
  });

  describe('given a mixin registered in the container, with a member that injects', () => {
    beforeEach(() => {
      di.registerMixin(
        getDiMixin({
          id: 'some-mixin',

          members: {
            someInject: di => alias => `injected: ${di.inject(alias)()}`,
          },
        }),
      );
    });

    it('a component that declares consumptions has the member in its di, and injects with it as itself', () => {
      const someTokenBoundToScope = getInjectionToken2({
        id: 'some-token-bound-to-scope',
        cardinality: 'one',
        boundToScope: true,
      })();

      let SomeComponent;

      const someScope = getInjectable2({
        id: 'some-scope',

        instantiate: di => () => {
          SomeComponent = getInjectableComponent2({
            id: 'some-component',
            consumptions: [someTokenBoundToScope],

            Component: ({ di }) => (
              <div>{di.someInject(someTokenBoundToScope)}</div>
            ),
          });

          di.register(
            getInjectable2({
              id: 'some-contribution',
              injectionToken: someTokenBoundToScope,
              instantiate: () => () => 'some-instance-of-the-scope',
            }),

            SomeComponent,
          );
        },
      });

      di.register(someScope);
      di.inject(someScope);

      expect(getRenderedText(di, <SomeComponent />)).toBe(
        'injected: some-instance-of-the-scope',
      );
    });

    it('given a token the component did not declare, when the member injects it, rendering throws', () => {
      const someUndeclaredToken = getInjectionToken2({
        id: 'some-undeclared-token',
        cardinality: 'one',
      })();

      const SomeComponent = getInjectableComponent2({
        id: 'some-component',
        consumptions: [],
        Component: ({ di }) => <div>{di.someInject(someUndeclaredToken)}</div>,
      });

      di.register(
        SomeComponent,

        getInjectable2({
          id: 'some-contribution',
          injectionToken: someUndeclaredToken,
          instantiate: () => () => 'irrelevant',
        }),
      );

      expect(getRenderingError(di, <SomeComponent />)).toContain(
        'Tried to inject "some-undeclared-token" from "some-component", but it is not a declared consumption.',
      );
    });
  });
});
