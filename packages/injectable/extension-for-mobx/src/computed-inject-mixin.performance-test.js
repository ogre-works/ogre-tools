import { autorun, configure } from 'mobx';

import {
  createContainer,
  getInjectable2,
  getInjectionToken2,
} from '@ogre-tools/injectable';

import { registerMobX } from './registerMobx';

const performance = require('perf_hooks').performance;

configure({
  enforceActions: 'never',
  computedRequiresReaction: false,
  reactionRequiresObservable: false,
  observableRequiresReaction: false,
});

// What reading through a reactive member of the `di` costs, by the kind of
// parameters given: the computed read is found by each parameter in turn, a
// primitive by its value and an object by its reference.
const measure = (name, setup, run, limit) => {
  const times = [];

  for (let round = 0; round < 30; round++) {
    const context = setup();

    global.gc?.();

    const p1 = performance.now();

    run(context);

    // The first rounds warm the code up, and are left out.
    if (round >= 5) times.push(performance.now() - p1);

    context.dispose?.();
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

const N = 1000000;

const getReader = () => {
  const di = createContainer('some-container');

  registerMobX(di);

  const someToken = getInjectionToken2({
    id: 'some-token',
    cardinality: 'zero-or-many',
  })();

  di.register(
    getInjectable2({
      id: 'some-contribution',
      injectionToken: someToken,
      instantiate: () => () => 'some-instance',
    }),
  );

  return di.computedInjectMany(someToken);
};

// Read while observed, as in an application: the computed is then kept, and
// a read is finding it and reading what it has.
const observing = (getValues, ...args) => {
  const dispose = autorun(() => getValues(...args));

  return { getValues, dispose };
};

describe('computed-inject-mixin.performance', () => {
  it('reading 1M times with no parameter is quick enough', () => {
    measure(
      'read 1M times, no parameter',
      () => observing(getReader()),
      ({ getValues }) => {
        for (let i = 0; i < N; i++) getValues();
      },
      5000,
    );
  });

  it('reading 1M times with a primitive parameter is quick enough', () => {
    measure(
      'read 1M times, a primitive parameter',
      () => observing(getReader(), 'some-parameter'),
      ({ getValues }) => {
        for (let i = 0; i < N; i++) getValues('some-parameter');
      },
      5000,
    );
  });

  it('reading 1M times with an object parameter is quick enough', () => {
    const someObject = { some: 'object' };

    measure(
      'read 1M times, an object parameter',
      () => observing(getReader(), someObject),
      ({ getValues }) => {
        for (let i = 0; i < N; i++) getValues(someObject);
      },
      5000,
    );
  });

  it('reading 1M times with a primitive and an object parameter is quick enough', () => {
    const someObject = { some: 'object' };

    measure(
      'read 1M times, a primitive and an object parameter',
      () => observing(getReader(), 'some-parameter', someObject),
      ({ getValues }) => {
        for (let i = 0; i < N; i++) getValues('some-parameter', someObject);
      },
      5000,
    );
  });

  it('reading 100k times, each with an object parameter of its own, is quick enough', () => {
    measure(
      'read 100k times, each with an object parameter of its own',
      () => ({ getValues: getReader() }),
      ({ getValues }) => {
        for (let i = 0; i < 100000; i++) getValues({ some: i });
      },
      5000,
    );
  });
});
