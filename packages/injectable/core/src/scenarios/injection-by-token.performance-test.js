import createContainer from '../dependency-injection-container/createContainer';
import getInjectable2 from '../getInjectable2/getInjectable2';
import { getInjectionToken2 } from '../getInjectionToken2/getInjectionToken2';
import {
  instantiationDecoratorToken,
  registrationCallbackToken,
} from '../dependency-injection-container/tokens';

const performance = require('perf_hooks').performance;

const N = 20000;

// The paths an inject by token takes, which the other benchmarks, injecting by
// injectable, do not: resolving the token, checking its cardinality, and what
// a token bound to scope must not add to for a token that is not.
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

const getTokensWithInjectables = () => {
  const pairs = [];

  for (let i = 0; i < N; i++) {
    const token = getInjectionToken2({
      id: `some-token-${i}`,
      cardinality: 'one',
    })();

    pairs.push({
      token,

      injectable: getInjectable2({
        id: `some-injectable-${i}`,
        injectionToken: token,
        instantiate: () => () => null,
      }),
    });
  }

  return pairs;
};

const getRegistered = (...others) => {
  const di = createContainer('some-container');
  const pairs = getTokensWithInjectables();

  di.register(...others, ...pairs.map(pair => pair.injectable));

  return { di, pairs };
};

describe('injection-by-token.performance', () => {
  it('registering 20k injectables with tokens of one is quick enough', () => {
    measure(
      'register 20k with tokens of one',
      () => ({
        di: createContainer('some-container'),
        pairs: getTokensWithInjectables(),
      }),
      ({ di, pairs }) => di.register(...pairs.map(pair => pair.injectable)),
      60,
    );
  });

  it('registering 20k injectables with a registration callback present is quick enough', () => {
    measure(
      'register 20k with a registration callback present',
      () => {
        const di = createContainer('some-container');

        di.register(
          getInjectable2({
            id: 'some-callback',
            injectionToken: registrationCallbackToken,
            instantiate: () => () => () => {},
          }),
        );

        return { di, pairs: getTokensWithInjectables() };
      },
      ({ di, pairs }) => di.register(...pairs.map(pair => pair.injectable)),
      60,
    );
  });

  it('injecting 20k tokens for the first time is quick enough', () => {
    measure(
      'first inject by token, 20k',
      () => getRegistered(),
      ({ di, pairs }) => {
        for (let i = 0; i < N; i++) di.inject(pairs[i].token);
      },
      80,
    );
  });

  it('injecting 20k tokens for the first time with an unrelated instantiation decorator present is quick enough', () => {
    measure(
      'first inject by token with an unrelated instantiation decorator, 20k',
      () => {
        const unrelated = getInjectable2({
          id: 'some-unrelated',
          instantiate: () => () => null,
        });

        return getRegistered(
          unrelated,

          getInjectable2({
            id: 'some-decorator',
            injectionToken: instantiationDecoratorToken.for(unrelated),
            instantiate: () => () => toBeDecorated => toBeDecorated,
          }),
        );
      },
      ({ di, pairs }) => {
        for (let i = 0; i < N; i++) di.inject(pairs[i].token);
      },
      200,
    );
  });

  it('injecting already instantiated tokens a million times is quick enough', () => {
    measure(
      'repeated inject by token, 1M',
      () => {
        const registered = getRegistered();

        for (let i = 0; i < N; i++)
          registered.di.inject(registered.pairs[i].token);

        return registered;
      },
      ({ di, pairs }) => {
        for (let round = 0; round < 50; round++) {
          for (let i = 0; i < N; i++) di.inject(pairs[i].token);
        }
      },
      2500,
    );
  });

  it('injecting many of 100 for 20k times is quick enough', () => {
    const someToken = getInjectionToken2({
      id: 'some-token-of-many',
      cardinality: 'zero-or-many',
    })();

    measure(
      'repeated injectMany of 100, 20k times',
      () => {
        const di = createContainer('some-container');
        const injectables = [];

        for (let i = 0; i < 100; i++) {
          injectables.push(
            getInjectable2({
              id: `some-of-many-${i}`,
              injectionToken: someToken,
              instantiate: () => () => null,
            }),
          );
        }

        di.register(...injectables);
        di.injectMany(someToken);

        return { di };
      },
      ({ di }) => {
        for (let i = 0; i < N; i++) di.injectMany(someToken);
      },
      3500,
    );
  });

  it('20k consumers injecting a token from their own di is quick enough', () => {
    measure(
      'consumer injecting by token from its own di, 20k',
      () => {
        const { di, pairs } = getRegistered();

        const consumers = pairs.map(({ token }, i) =>
          getInjectable2({
            id: `some-consumer-${i}`,
            consumptions: [token],

            instantiate: di => {
              di.inject(token)();

              return () => null;
            },
          }),
        );

        di.register(...consumers);

        return { di, consumers };
      },
      ({ di, consumers }) => {
        for (let i = 0; i < N; i++) di.inject(consumers[i]);
      },
      200,
    );
  });
});
