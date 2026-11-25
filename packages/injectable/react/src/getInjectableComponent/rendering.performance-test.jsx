import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';

import {
  createContainer,
  getInjectable2,
  getInjectionToken2,
} from '@ogre-tools/injectable';

import { DiContextProvider } from '../withInjectables/withInjectables';
import { getInjectableComponent2 } from './getInjectableComponent2';
import { useInject2 } from '../useInject/useInject2';

const performance = require('perf_hooks').performance;

const N = 5000;
const UPDATES = 10;

// What rendering through injectable costs: the same component many times
// under one parent, as rows and cells are, mounted and then rendered again.
// Nothing is drawn, so what is measured is React's work and the injects.
//
// Run with NODE_ENV=production for what an application pays: the development
// build of React does much more for each component.
const measure = (name, setup, run, limit) => {
  const times = [];

  for (let round = 0; round < 25; round++) {
    const context = setup();

    global.gc?.();

    const p1 = performance.now();

    run(context);

    times.push(performance.now() - p1);

    context.root.unmount();
  }

  times.sort((a, b) => a - b);

  const median = times[Math.floor(times.length / 2)];

  console.log(
    `[BENCH] ${name}: median ${median.toFixed(2)}ms, min ${times[0].toFixed(2)}ms`,
  );

  expect(median).toBeLessThan(limit);
};

const indexes = Array.from({ length: N }, (_, i) => i);

const getRenderer = (di, SomeComponent) => {
  const root = createRoot(document.createElement('div'));

  const render = tick =>
    flushSync(() =>
      root.render(
        <DiContextProvider value={di}>
          {indexes.map(i => (
            <SomeComponent key={i} tick={tick} />
          ))}
        </DiContextProvider>,
      ),
    );

  return { root, render };
};

const measureMountAndUpdate = (name, getDiAndComponent) => {
  it(`mounting 5k of ${name} is quick enough`, () => {
    measure(
      `mount 5k, ${name}`,
      () => {
        const { di, SomeComponent } = getDiAndComponent();

        return getRenderer(di, SomeComponent);
      },
      ({ render }) => render(0),
      2000,
    );
  });

  it(`rendering 5k of ${name} again, 10 times, is quick enough`, () => {
    measure(
      `render 5k again 10 times, ${name}`,
      () => {
        const { di, SomeComponent } = getDiAndComponent();
        const renderer = getRenderer(di, SomeComponent);

        renderer.render(0);

        return renderer;
      },
      ({ render }) => {
        for (let tick = 1; tick <= UPDATES; tick++) render(tick);
      },
      10000,
    );
  });
};

describe('rendering.performance', () => {
  measureMountAndUpdate('a plain component', () => ({
    di: createContainer('some-container'),
    SomeComponent: () => null,
  }));

  measureMountAndUpdate('an injectable component', () => {
    const di = createContainer('some-container');

    const SomeComponent = getInjectableComponent2({
      id: 'some-component',
      Component: () => null,
    });

    di.register(SomeComponent);

    return { di, SomeComponent };
  });

  measureMountAndUpdate(
    'an injectable component injecting a token with a hook',
    () => {
      const di = createContainer('some-container');

      const someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
      })();

      const SomeComponent = getInjectableComponent2({
        id: 'some-component',

        Component: () => {
          useInject2(someToken)();

          return null;
        },
      });

      di.register(
        SomeComponent,

        getInjectable2({
          id: 'some-injectable',
          injectionToken: someToken,
          instantiate: () => () => 'some-instance',
        }),
      );

      return { di, SomeComponent };
    },
  );
  // What declaring consumptions adds: the component is given its own `di` as
  // a prop, and injects through it.
  if (process.env.WITH_DI_OF_COMPONENT) {
    const getContainerWithToken = getComponent => {
      const di = createContainer('some-container');

      const someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
      })();

      const SomeComponent = getComponent(someToken);

      di.register(
        SomeComponent,

        getInjectable2({
          id: 'some-injectable',
          injectionToken: someToken,
          instantiate: () => () => 'some-instance',
        }),
      );

      return { di, SomeComponent };
    };

    measureMountAndUpdate('an injectable component declaring a token', () =>
      getContainerWithToken(someToken =>
        getInjectableComponent2({
          id: 'some-component',
          consumptions: [someToken],
          Component: () => null,
        }),
      ),
    );

    measureMountAndUpdate(
      'an injectable component injecting a token through its di',
      () =>
        getContainerWithToken(someToken =>
          getInjectableComponent2({
            id: 'some-component',
            consumptions: [someToken],

            Component: ({ di }) => {
              di.inject(someToken)();

              return null;
            },
          }),
        ),
    );
  }

  // What a token bound to scope adds, for a component in a scope: declaring
  // it, injecting it with the hook, and what was written before the hook took
  // such tokens, an injectable of the scope injecting it for the component.
  const getScopeWith = getToBeRegistered => {
    const di = createContainer('some-container');

    const someToken = getInjectionToken2({
      id: 'some-token-bound-to-scope',
      cardinality: 'one',
      boundToScope: true,
    })();

    const someScope = getInjectable2({
      id: 'some-scope',

      instantiate: di => () => {
        di.register(
          getInjectable2({
            id: 'some-contribution',
            injectionToken: someToken,
            instantiate: () => () => 'some-instance',
          }),

          ...getToBeRegistered(someToken),
        );
      },
    });

    di.register(someScope);
    di.inject(someScope);

    return di;
  };

  if (process.env.WITH_TOKENS_BOUND_TO_SCOPE) {
    measureMountAndUpdate(
      'an injectable component declaring a token bound to scope',
      () => {
        let SomeComponent;

        const di = getScopeWith(someToken => {
          SomeComponent = getInjectableComponent2({
            id: 'some-component',
            consumptions: [someToken],
            Component: () => null,
          });

          return [SomeComponent];
        });

        return { di, SomeComponent };
      },
    );

    measureMountAndUpdate(
      'an injectable component injecting a token bound to scope with a hook',
      () => {
        let SomeComponent;

        const di = getScopeWith(someToken => {
          SomeComponent = getInjectableComponent2({
            id: 'some-component',
            consumptions: [someToken],

            Component: () => {
              useInject2(someToken)();

              return null;
            },
          });

          return [SomeComponent];
        });

        return { di, SomeComponent };
      },
    );
  }

  if (process.env.WITH_DI_OF_COMPONENT) {
    measureMountAndUpdate(
      'an injectable component injecting a token bound to scope through its di',
      () => {
        let SomeComponent;

        const di = getScopeWith(someToken => {
          SomeComponent = getInjectableComponent2({
            id: 'some-component',
            consumptions: [someToken],

            Component: ({ di }) => {
              di.inject(someToken)();

              return null;
            },
          });

          return [SomeComponent];
        });

        return { di, SomeComponent };
      },
    );
  }

  measureMountAndUpdate(
    'an injectable component injecting, with a hook, an injectable of its scope that injects a token bound to scope',
    () => {
      let SomeComponent;

      const di = getScopeWith(someToken => {
        const someInjectable = getInjectable2({
          id: 'some-injectable',
          consumptions: [someToken],
          instantiate: di => () => di.inject(someToken)(),
        });

        SomeComponent = getInjectableComponent2({
          id: 'some-component',

          Component: () => {
            useInject2(someInjectable)();

            return null;
          },
        });

        return [someInjectable, SomeComponent];
      });

      return { di, SomeComponent };
    },
  );
});
