import createContainer from '../dependency-injection-container/createContainer';
import getInjectable from '../getInjectable/getInjectable';
import getInjectable2 from '../getInjectable2/getInjectable2';
import lifecycleEnum from '../dependency-injection-container/lifecycleEnum';

const performance = require('perf_hooks').performance;

// What injecting an instance that is already there costs: the most common
// thing a container is asked for.
const measure = (name, setup, run, limit) => {
  const times = [];

  for (let round = 0; round < 30; round++) {
    const context = setup();

    global.gc?.();

    const p1 = performance.now();

    run(context);

    // The first rounds warm the code up, and are left out.
    if (round >= 5) times.push(performance.now() - p1);
  }

  times.sort((a, b) => a - b);

  const median = times[Math.floor(times.length / 2)];

  console.log(
    `[BENCH] ${name}: median ${median.toFixed(2)}ms, min ${times[0].toFixed(
      2,
    )}ms`,
  );

  expect(median).toBeLessThan(limit);
};

const N = 2000000;

describe('remembered-instances.performance', () => {
  [
    ['an object', () => ({})],
    ['null', () => null],
  ].forEach(([kind, getInstance]) => {
    it(`injecting a singleton that is ${kind} 2M times is quick enough`, () => {
      measure(
        `inject a singleton that is ${kind}, 2M`,
        () => {
          const di = createContainer('some-container');

          const someInjectable = getInjectable({
            id: 'some-injectable',
            instantiate: getInstance,
            lifecycle: lifecycleEnum.singleton,
          });

          di.register(someInjectable);
          di.inject(someInjectable);

          return { di, someInjectable };
        },
        ({ di, someInjectable }) => {
          for (let i = 0; i < N; i++) di.inject(someInjectable);
        },
        5000,
      );
    });

    it(`injecting an injectable2 that is ${kind} 2M times is quick enough`, () => {
      measure(
        `inject an injectable2 that is ${kind}, 2M`,
        () => {
          const di = createContainer('some-container');

          const someInjectable = getInjectable2({
            id: 'some-injectable',
            instantiate: () => getInstance,
          });

          di.register(someInjectable);
          di.inject(someInjectable);

          return { di, someInjectable };
        },
        ({ di, someInjectable }) => {
          for (let i = 0; i < N; i++) di.inject(someInjectable);
        },
        5000,
      );
    });

    it(`injecting an injectable2 that is ${kind} with a parameter 2M times is quick enough`, () => {
      measure(
        `inject an injectable2 that is ${kind} with a parameter, 2M`,
        () => {
          const di = createContainer('some-container');

          const someInjectable = getInjectable2({
            id: 'some-injectable',
            instantiate: () => getInstance,
          });

          di.register(someInjectable);
          di.inject(someInjectable, 'some-parameter');

          return { di, someInjectable };
        },
        ({ di, someInjectable }) => {
          for (let i = 0; i < N; i++)
            di.inject(someInjectable, 'some-parameter');
        },
        10000,
      );
    });
    it(`injecting a keyed singleton that is ${kind} 2M times is quick enough`, () => {
      measure(
        `inject a keyed singleton that is ${kind}, 2M`,
        () => {
          const di = createContainer('some-container');

          const someInjectable = getInjectable({
            id: 'some-injectable',
            instantiate: getInstance,

            lifecycle: lifecycleEnum.keyedSingleton({
              getInstanceKey: (di, parameter) => parameter,
            }),
          });

          di.register(someInjectable);
          di.inject(someInjectable, 'some-parameter');

          return { di, someInjectable };
        },
        ({ di, someInjectable }) => {
          for (let i = 0; i < N; i++)
            di.inject(someInjectable, 'some-parameter');
        },
        10000,
      );
    });
  });
});
