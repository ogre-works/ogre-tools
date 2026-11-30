import createContainer from '../dependency-injection-container/createContainer';
import getInjectable2 from '../getInjectable2/getInjectable2';
import { getDiMixin } from '../getDiMixin/getDiMixin';

const performance = require('perf_hooks').performance;

// What mixins cost, where it would show: the `di` of an injectable is made
// once for each instantiation, so each case is measured without a mixin,
// with one, and with many members, to be read side by side. A mixin must
// cost nothing to an instantiation that does not use it.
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

const getMixinWith = numberOfMembers =>
  getDiMixin({
    id: 'some-mixin',

    members: Object.fromEntries(
      Array.from({ length: numberOfMembers }, (_, i) => [
        `someMember${i}`,
        di => alias => di.inject(alias)(),
      ]),
    ),
  });

const kinds = [
  { numberOfMembers: 0, kind: 'no mixin' },
  { numberOfMembers: 4, kind: 'a mixin of 4 members' },
  { numberOfMembers: 20, kind: 'a mixin of 20 members' },
];

const getContainer = numberOfMembers => {
  const di = createContainer('some-container');

  if (numberOfMembers > 0) {
    di.registerMixin(getMixinWith(numberOfMembers));
  }

  return di;
};

const N = 30000;

describe('di-mixins.performance', () => {
  kinds.forEach(({ numberOfMembers, kind }) => {
    it(`instantiating 30k singletons that each inject, with ${kind}, is quick enough`, () => {
      measure(
        `instantiate 30k singletons, ${kind}`,
        () => {
          const di = getContainer(numberOfMembers);

          const child = getInjectable2({
            id: 'some-child',
            instantiate: () => () => 'some-instance',
          });

          const parents = Array.from({ length: N }, (_, i) =>
            getInjectable2({
              id: `some-parent-${i}`,

              instantiate: di => {
                di.inject(child)();

                return () => null;
              },
            }),
          );

          di.register(child, ...parents);

          return { di, parents };
        },
        ({ di, parents }) => {
          for (let i = 0; i < N; i++) di.inject(parents[i]);
        },
        2000,
      );
    });

    it(`injecting a transient 30k times, with ${kind}, is quick enough`, () => {
      measure(
        `inject a transient 30k times, ${kind}`,
        () => {
          const di = getContainer(numberOfMembers);

          const child = getInjectable2({
            id: 'some-child',
            instantiate: () => () => 'some-instance',
          });

          const transient = getInjectable2({
            id: 'some-transient',
            transient: true,

            instantiate: di => {
              di.inject(child)();

              return () => null;
            },
          });

          di.register(child, transient);

          return { di, transient };
        },
        ({ di, transient }) => {
          for (let i = 0; i < N; i++) di.inject(transient);
        },
        2000,
      );
    });

    it(`injecting 1M times through one di, with ${kind}, is quick enough`, () => {
      measure(
        `inject 1M times through one di, ${kind}`,
        () => {
          const di = getContainer(numberOfMembers);

          const child = getInjectable2({
            id: 'some-child',
            instantiate: () => () => 'some-instance',
          });

          const parent = getInjectable2({
            id: 'some-parent',

            instantiate: di => () => {
              for (let i = 0; i < 1000000; i++) di.inject(child)();
            },
          });

          di.register(child, parent);

          return { run: di.inject2(parent) };
        },
        ({ run }) => run(),
        5000,
      );
    });
  });

  it('transient instantiations that each read a member of a mixin, 30k, is quick enough', () => {
    measure(
      'inject a transient that reads a member of a mixin 30k times',
      () => {
        const di = getContainer(4);

        const child = getInjectable2({
          id: 'some-child',
          instantiate: () => () => 'some-instance',
        });

        const transient = getInjectable2({
          id: 'some-transient',
          transient: true,

          instantiate: di => {
            di.someMember0(child);

            return () => null;
          },
        });

        di.register(child, transient);

        return { di, transient };
      },
      ({ di, transient }) => {
        for (let i = 0; i < N; i++) di.inject(transient);
      },
      2000,
    );
  });

  it('calling a member of a mixin 1M times through one di is quick enough', () => {
    measure(
      'call a member of a mixin 1M times through one di',
      () => {
        const di = getContainer(4);

        const child = getInjectable2({
          id: 'some-child',
          instantiate: () => () => 'some-instance',
        });

        const parent = getInjectable2({
          id: 'some-parent',

          instantiate: di => () => {
            for (let i = 0; i < 1000000; i++) di.someMember0(child);
          },
        });

        di.register(child, parent);

        return { run: di.inject2(parent) };
      },
      ({ run }) => run(),
      5000,
    );
  });
});
