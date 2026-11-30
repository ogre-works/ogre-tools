import createContainer from '../dependency-injection-container/createContainer';
import getInjectable2 from '../getInjectable2/getInjectable2';
import { getInjectionToken2 } from '../getInjectionToken2/getInjectionToken2';

const performance = require('perf_hooks').performance;

// What a token bound to scope costs where it is used: many scopes beside each
// other, three deep, each contributing its own "one" and injecting it. Each
// case is measured for the bound token and for what would be written without
// it, a token of its own for each scope, so the two can be read side by side.
const measure = (name, setup, run, limit) => {
  const times = [];

  for (let round = 0; round < 15; round++) {
    const context = setup();

    global.gc?.();

    const p1 = performance.now();

    run(context);

    times.push(performance.now() - p1);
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

const getScope = (id, getToBeRegistered) =>
  getInjectable2({
    id,

    instantiate: di => () => {
      di.register(...getToBeRegistered());

      return null;
    },
  });

// A container with the scopes registered, but not yet instantiated: nothing of
// theirs is registered before `registerScopes`.
const getContainerWithScopes = ({ bound, numberOfScopes }) => {
  const di = createContainer('some-container');

  const boundToken = getInjectionToken2({
    id: 'some-token-bound-to-scope',
    cardinality: 'one',
    boundToScope: true,
  })();

  const consumers = [];
  const scopes = [];

  for (let i = 0; i < numberOfScopes; i++) {
    const token = bound
      ? boundToken
      : getInjectionToken2({ id: `some-token-${i}`, cardinality: 'one' })();

    const contribution = getInjectable2({
      id: `some-contribution-${i}`,
      injectionToken: token,
      instantiate: () => () => i,
    });

    const consumer = getInjectable2({
      id: `some-consumer-${i}`,
      consumptions: [token],
      instantiate: di => () => () => di.inject(token)(),
    });

    consumers.push(consumer);

    scopes.push(getScope(`some-scope-${i}`, () => [contribution, consumer]));
  }

  const middleScope = getScope('some-middle-scope', () => scopes);
  const outerScope = getScope('some-outer-scope', () => [middleScope]);

  di.register(outerScope);
  di.inject(outerScope);
  di.inject(middleScope);

  const registerScopes = () => {
    for (let i = 0; i < numberOfScopes; i++) di.inject(scopes[i]);
  };

  return { di, consumers, registerScopes };
};

const kinds = [
  { bound: true, kind: 'a token bound to scope' },
  { bound: false, kind: 'a token of its own for each scope' },
];

describe('scope-bound-injection-tokens.performance', () => {
  [200, 1000].forEach(numberOfScopes => {
    kinds.forEach(({ bound, kind }) => {
      it(`${numberOfScopes} scopes each registering a contribution to ${kind} is quick enough`, () => {
        measure(
          `register in ${numberOfScopes} scopes, ${kind}`,
          () => getContainerWithScopes({ bound, numberOfScopes }),
          ({ registerScopes }) => registerScopes(),
          1000,
        );
      });

      it(`a consumer in each of ${numberOfScopes} scopes injecting ${kind} for the first time is quick enough`, () => {
        measure(
          `first inject in ${numberOfScopes} scopes, ${kind}`,
          () => {
            const context = getContainerWithScopes({ bound, numberOfScopes });

            context.registerScopes();

            return context;
          },
          ({ di, consumers }) => {
            for (let i = 0; i < numberOfScopes; i++) di.inject(consumers[i])();
          },
          1000,
        );
      });

      it(`a consumer among ${numberOfScopes} scopes injecting ${kind} 20k times is quick enough`, () => {
        measure(
          `repeated inject among ${numberOfScopes} scopes, 20k, ${kind}`,
          () => {
            const context = getContainerWithScopes({ bound, numberOfScopes });

            context.registerScopes();

            const get = context.di.inject(context.consumers[0]);

            get();

            return { get };
          },
          ({ get }) => {
            for (let i = 0; i < 20000; i++) get();
          },
          5000,
        );
      });
    });
  });
});
