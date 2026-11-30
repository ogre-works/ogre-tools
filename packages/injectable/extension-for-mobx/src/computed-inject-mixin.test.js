import { autorun, configure, runInAction } from 'mobx';

import {
  createContainer,
  getInjectable2,
  getInjectionToken2,
} from '@ogre-tools/injectable';

import {
  computedInjectMany2InjectionToken,
  computedInjectManyInjectionToken,
} from './computedInjectMany';

import {
  computedInjectMaybe2InjectionToken,
  computedInjectMaybeInjectionToken,
} from './computedInjectMaybe';

import { registerMobX } from './registerMobx';

// Garbage collection on demand, which a test of what is held weakly needs.
const getGarbageCollector = () => {
  require('v8').setFlagsFromString('--expose-gc');

  return require('vm').runInNewContext('gc');
};

describe('reactive injects of tokens bound to scope', () => {
  let di;

  // What observing gives, each time it changes. Nothing is stopped: each test
  // has a container of its own, which nothing changes once the test is over.
  const observe = get => {
    const observed = [];

    autorun(() => observed.push(get()));

    return observed;
  };

  beforeEach(() => {
    configure({
      enforceActions: 'always',
      computedRequiresReaction: true,
      reactionRequiresObservable: true,
      observableRequiresReaction: true,
    });

    di = createContainer('some-container');
    registerMobX(di);
  });

  describe('given a token of many bound to scope, contributed to by the container and by a scope, and a consumer in the scope and one in a scope beside it', () => {
    let someToken;
    let getContribution;
    let registerInScope;
    let registerInScopeBeside;
    let consumerIn;

    beforeEach(() => {
      someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'zero-or-many',
        boundToScope: true,
      })();

      getContribution = id =>
        getInjectable2({
          id,
          instantiate: () => () => id,
          injectionToken: someToken,
        });

      const getConsumer = () =>
        getInjectable2({
          id: 'some-consumer',
          consumptions: [someToken],

          instantiate: di => () => ({
            many: di.computedInjectMany(someToken),
            manyWithMeta: di.computedInjectManyWithMeta(someToken),
          }),
        });

      consumerIn = { scope: getConsumer(), scopeBeside: getConsumer() };

      const getScope = (id, ...toBeRegistered) =>
        getInjectable2({
          id,

          instantiate: di => () => {
            di.register(...toBeRegistered);

            return di.register;
          },
        });

      const someScope = getScope(
        'some-scope',
        getContribution('contribution-of-scope'),
        consumerIn.scope,
      );

      const someScopeBeside = getScope(
        'some-scope-beside',
        consumerIn.scopeBeside,
      );

      runInAction(() => {
        di.register(
          getContribution('contribution-of-container'),
          someScope,
          someScopeBeside,
        );

        registerInScope = di.inject(someScope);
        registerInScopeBeside = di.inject(someScopeBeside);
      });
    });

    it('the consumer in the scope gets the contributions of the container and of its scope', () => {
      const observed = observe(() => di.inject(consumerIn.scope).many());

      expect(observed).toEqual([
        ['contribution-of-container', 'contribution-of-scope'],
      ]);
    });

    it('the consumer in the scope beside gets only the contribution of the container', () => {
      const observed = observe(() => di.inject(consumerIn.scopeBeside).many());

      expect(observed).toEqual([['contribution-of-container']]);
    });

    it('with meta, the consumer in the scope gets the contributions of the container and of its scope', () => {
      const observed = observe(() =>
        di.inject(consumerIn.scope).manyWithMeta(),
      );

      expect(observed).toEqual([
        [
          {
            instance: 'contribution-of-container',
            meta: { id: 'contribution-of-container' },
          },
          {
            instance: 'contribution-of-scope',
            meta: { id: 'some-scope:contribution-of-scope' },
          },
        ],
      ]);
    });

    it('when the scope contributes more, the consumer in the scope gets that too', () => {
      const observed = observe(() => di.inject(consumerIn.scope).many());

      runInAction(() => {
        registerInScope(getContribution('later-contribution-of-scope'));
      });

      expect(observed).toEqual([
        ['contribution-of-container', 'contribution-of-scope'],

        [
          'contribution-of-container',
          'contribution-of-scope',
          'later-contribution-of-scope',
        ],
      ]);
    });

    it('when the scope beside contributes, the consumer in the scope does not get that', () => {
      const observed = observe(() => di.inject(consumerIn.scope).many());

      runInAction(() => {
        registerInScopeBeside(getContribution('contribution-of-scope-beside'));
      });

      expect(observed.at(-1)).toEqual([
        'contribution-of-container',
        'contribution-of-scope',
      ]);
    });

    it('asked for again, the consumer gets the same factory', () => {
      const someInjectable = getInjectable2({
        id: 'some-injectable',
        consumptions: [someToken],

        instantiate: di => () =>
          di.computedInjectMany(someToken) === di.computedInjectMany(someToken),
      });

      di.register(someInjectable);

      expect(di.inject(someInjectable)).toBe(true);
    });

    it('the helper that is injected refuses the token, telling what to use', () => {
      const getMany = di.inject2(computedInjectMany2InjectionToken)(someToken);

      expect(() => getMany()).toThrow(
        'Tried to inject "some-token" reactively, but it is bound to scope, and the helpers that are injected know no scope. Use the "computedInjectMany" or "computedInjectMaybe" of the di of the injecting party, or their with-meta variants.',
      );
    });

    it('the older helper that is injected refuses the token as well', () => {
      const computedInjectMany = di.inject(computedInjectManyInjectionToken);

      expect(() => computedInjectMany(someToken)).toThrow(
        'Tried to inject "some-token" reactively, but it is bound to scope',
      );
    });
  });

  describe('given a token of many bound to scope that an injectable does not declare as a consumption', () => {
    it('the reactive inject is refused, as an inject of its own is', () => {
      const someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'zero-or-many',
        boundToScope: true,
      })();

      const someInjectable = getInjectable2({
        id: 'some-injectable',
        instantiate: di => () => di.computedInjectMany(someToken),
      });

      di.register(someInjectable);

      const getMany = di.inject(someInjectable);
      let error;

      autorun(() => {
        try {
          getMany();
        } catch (thrown) {
          error = thrown;
        }
      });

      expect(error.message).toBe(
        'Tried to inject "some-token" from "some-injectable", but it is not a declared consumption.',
      );
    });
  });

  describe('given a token of zero or one bound to scope, and a consumer in a scope', () => {
    let someToken;
    let someConsumer;
    let registerInScope;
    let someContribution;

    beforeEach(() => {
      someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'zero-or-one',
        boundToScope: true,
      })();

      someContribution = getInjectable2({
        id: 'some-contribution',
        instantiate: () => () => 'some-instance',
        injectionToken: someToken,
      });

      someConsumer = getInjectable2({
        id: 'some-consumer',
        consumptions: [someToken],

        instantiate: di => () => ({
          maybe: di.computedInjectMaybe(someToken),
          maybeWithMeta: di.computedInjectMaybeWithMeta(someToken),
        }),
      });

      const someScope = getInjectable2({
        id: 'some-scope',

        instantiate: di => () => {
          di.register(someConsumer);

          return di.register;
        },
      });

      runInAction(() => {
        di.register(someScope);
        registerInScope = di.inject(someScope);
      });
    });

    it('with nothing contributed, the consumer gets undefined', () => {
      const observed = observe(() => di.inject(someConsumer).maybe());

      expect(observed).toEqual([undefined]);
    });

    it('when the scope contributes, the consumer gets the contribution', () => {
      const observed = observe(() => di.inject(someConsumer).maybe());

      runInAction(() => registerInScope(someContribution));

      expect(observed).toEqual([undefined, 'some-instance']);
    });

    it('when the contribution is deregistered, the consumer gets undefined again', () => {
      runInAction(() => registerInScope(someContribution));

      const observed = observe(() => di.inject(someConsumer).maybe());

      runInAction(() => di.deregister(someContribution));

      expect(observed).toEqual(['some-instance', undefined]);
    });

    it('with meta, the consumer gets the contribution with its meta', () => {
      runInAction(() => registerInScope(someContribution));

      const observed = observe(() => di.inject(someConsumer).maybeWithMeta());

      expect(observed).toEqual([
        {
          instance: 'some-instance',
          meta: { id: 'some-scope:some-contribution' },
        },
      ]);
    });

    it('the helper that is injected refuses the token', () => {
      const getMaybe = di.inject2(computedInjectMaybe2InjectionToken)(
        someToken,
      );

      expect(() => getMaybe()).toThrow(
        'Tried to inject "some-token" reactively, but it is bound to scope',
      );
    });

    it('the older helper that is injected refuses the token as well', () => {
      const computedInjectMaybe = di.inject(computedInjectMaybeInjectionToken);

      expect(() => computedInjectMaybe(someToken)).toThrow(
        'Tried to inject "some-token" reactively, but it is bound to scope',
      );
    });
  });
});

describe('reactive injects as members of the di', () => {
  let di;

  beforeEach(() => {
    di = createContainer('some-container');

    registerMobX(di);
  });

  describe('given a token of many that is not bound to scope, and a consumer observing its contributions through its di', () => {
    let someToken;
    let observed;
    let someContribution;

    beforeEach(() => {
      someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'zero-or-many',
      })();

      someContribution = getInjectable2({
        id: 'some-contribution',
        injectionToken: someToken,
        instantiate: () => () => 'some-instance',
      });

      const someConsumer = getInjectable2({
        id: 'some-consumer',
        consumptions: [someToken],
        instantiate: di => () => di.computedInjectMany(someToken),
      });

      di.register(someConsumer);

      const getContributions = di.inject(someConsumer);

      observed = [];

      autorun(() => {
        observed.push(getContributions());
      });
    });

    it('with nothing contributed, the consumer gets nothing', () => {
      expect(observed).toEqual([[]]);
    });

    it('when something is contributed, the consumer gets it', () => {
      runInAction(() => {
        di.register(someContribution);
      });

      expect(observed).toEqual([[], ['some-instance']]);
    });

    it('when the contribution is deregistered, the consumer gets nothing again', () => {
      runInAction(() => {
        di.register(someContribution);
      });

      runInAction(() => {
        di.deregister(someContribution);
      });

      expect(observed).toEqual([[], ['some-instance'], []]);
    });
  });

  describe('given a token of many with a parameter, and the container itself observing its contributions', () => {
    let someToken;
    let observed;

    beforeEach(() => {
      someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'zero-or-many',
      })();

      observed = [];

      autorun(() => {
        observed.push(di.computedInjectMany(someToken)('some-parameter'));
      });
    });

    it('when something is contributed, the container gets it, for the parameter', () => {
      runInAction(() => {
        di.register(
          getInjectable2({
            id: 'some-contribution',
            injectionToken: someToken,
            instantiate: () => parameter => `instance-for-${parameter}`,
          }),
        );
      });

      expect(observed).toEqual([[], ['instance-for-some-parameter']]);
    });

    it('asked for again, the container gets the same factory', () => {
      expect(di.computedInjectMany(someToken)).toBe(
        di.computedInjectMany(someToken),
      );
    });

    it('with meta, the container gets the contributions with their meta', () => {
      di.register(
        getInjectable2({
          id: 'some-contribution',
          injectionToken: someToken,
          instantiate: () => parameter => `instance-for-${parameter}`,
        }),
      );

      const observedWithMeta = [];

      autorun(() => {
        observedWithMeta.push(
          di.computedInjectManyWithMeta(someToken)('some-parameter'),
        );
      });

      expect(observedWithMeta[0]).toEqual([
        {
          instance: 'instance-for-some-parameter',
          meta: { id: 'some-contribution' },
        },
      ]);
    });
  });

  describe('given a token of many whose contributions are promises and values, and a consumer observing them settled through its di', () => {
    let someToken;
    let observed;
    let observedWithMeta;
    let resolve;
    let reject;
    let somePromise;
    let getSettled;

    beforeEach(() => {
      someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'zero-or-many',
        boundToScope: true,
      })();

      somePromise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
      });

      const someConsumer = getInjectable2({
        id: 'some-consumer',
        consumptions: [someToken],

        instantiate: di => () => ({
          getSettled: di.computedInjectManySettled(someToken),
          getSettledWithMeta: di.computedInjectManySettledWithMeta(someToken),
        }),
      });

      di.register(
        getInjectable2({
          id: 'some-value-contribution',
          injectionToken: someToken,
          instantiate: () => () => 'some-value',
        }),

        getInjectable2({
          id: 'some-promise-contribution',
          injectionToken: someToken,
          instantiate: () => () => somePromise,
        }),

        someConsumer,
      );

      const consumer = di.inject(someConsumer);

      getSettled = consumer.getSettled;

      observed = [];
      observedWithMeta = [];

      autorun(() => {
        try {
          observed.push(getSettled());
        } catch (error) {
          observed.push(error);
        }
      });

      autorun(() => {
        try {
          observedWithMeta.push(consumer.getSettledWithMeta());
        } catch (error) {
          observedWithMeta.push(error);
        }
      });
    });

    it('before the promise settles, the consumer gets the value alone', () => {
      expect(observed).toEqual([['some-value']]);
    });

    it('when the promise resolves, the consumer gets what it resolved with, in its place', async () => {
      resolve('some-resolved-value');

      await somePromise;

      expect(observed).toEqual([
        ['some-value'],
        ['some-value', 'some-resolved-value'],
      ]);
    });

    it('when the promise resolves, with meta, the consumer gets what it resolved with and its meta', async () => {
      resolve('some-resolved-value');

      await somePromise;

      expect(observedWithMeta[1]).toEqual([
        { instance: 'some-value', meta: { id: 'some-value-contribution' } },
        {
          instance: 'some-resolved-value',
          meta: { id: 'some-promise-contribution' },
        },
      ]);
    });

    it('when the promise rejects, reading throws what it rejected with', async () => {
      const someError = new Error('some-error');

      reject(someError);

      await somePromise.catch(() => {});

      expect(observed).toEqual([['some-value'], someError]);
    });

    it('when a value is contributed while the promise is pending, the consumer gets that too', () => {
      runInAction(() => {
        di.register(
          getInjectable2({
            id: 'some-other-value-contribution',
            injectionToken: someToken,
            instantiate: () => () => 'some-other-value',
          }),
        );
      });

      expect(observed).toEqual([
        ['some-value'],
        ['some-value', 'some-other-value'],
      ]);
    });

    it('asked for again, the consumer gets the same factory', () => {
      expect(di.computedInjectManySettled(someToken)).toBe(
        di.computedInjectManySettled(someToken),
      );
    });
  });

  describe('given a token of many with parameters, a contribution that counts how many times it is asked, and reads that are observed', () => {
    let getValues;
    let timesAsked;

    // Reads each of the given sets of arguments while observed, as a
    // computed is kept only for as long as something observes it.
    const readObserved = (...setsOfArguments) => {
      const dispose = autorun(() => {
        setsOfArguments.forEach(args => getValues(...args));
      });

      return dispose;
    };

    beforeEach(() => {
      const someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'zero-or-many',
      })();

      timesAsked = 0;

      di.register(
        getInjectable2({
          id: 'some-contribution',
          injectionToken: someToken,

          instantiate: () => () => {
            timesAsked++;

            return 'some-instance';
          },
        }),
      );

      getValues = di.computedInjectMany(someToken);
    });

    it('when read twice with the same primitive, the contribution is asked once', () => {
      readObserved(['some-parameter'], ['some-parameter']);

      expect(timesAsked).toBe(1);
    });

    it('when read with different primitives, the contribution is asked for each', () => {
      readObserved(['some-parameter'], ['some-other-parameter']);

      expect(timesAsked).toBe(2);
    });

    it('when read twice with the same object, the contribution is asked once', () => {
      const someObject = { some: 'object' };

      readObserved([someObject], [someObject]);

      expect(timesAsked).toBe(1);
    });

    it('when read with objects that are alike but not the same, the contribution is asked for each', () => {
      readObserved([{ some: 'object' }], [{ some: 'object' }]);

      expect(timesAsked).toBe(2);
    });

    it('when read twice with the same function, the contribution is asked once', () => {
      const someFunction = () => {};

      readObserved([someFunction], [someFunction]);

      expect(timesAsked).toBe(1);
    });

    it('when read twice with the same primitive and object together, the contribution is asked once', () => {
      const someObject = { some: 'object' };

      readObserved(
        ['some-parameter', someObject],
        ['some-parameter', someObject],
      );

      expect(timesAsked).toBe(1);
    });

    it('when read with the same object but another primitive beside it, the contribution is asked for each', () => {
      const someObject = { some: 'object' };

      readObserved(
        [someObject, 'some-parameter'],
        [someObject, 'some-other-parameter'],
      );

      expect(timesAsked).toBe(2);
    });

    it('when read with null and with undefined, the contribution is asked for each', () => {
      readObserved([null], [undefined], [null], [undefined]);

      expect(timesAsked).toBe(2);
    });

    it('when an object it was read with is no longer held by anything else, the object is let go of', async () => {
      const collect = getGarbageCollector();

      // In a function of its own, for nothing here to hold the object.
      const readWithAnObject = () => {
        const someObject = { some: 'object' };
        const dispose = readObserved(['some-parameter', someObject]);

        dispose();

        return new WeakRef(someObject);
      };

      const reference = readWithAnObject();

      // What a WeakRef refers to is kept until the job that made it is over.
      await new Promise(resolve =>
        require('node:timers').setImmediate(resolve),
      );

      collect();

      expect(reference.deref()).toBe(undefined);
    });
  });

  it('given a container where MobX was not registered, the di of an injectable does not have the members', () => {
    const someOtherDi = createContainer('some-other-container');

    const someInjectable = getInjectable2({
      id: 'some-injectable',
      instantiate: di => () => typeof di.computedInjectMany,
    });

    someOtherDi.register(someInjectable);

    expect(someOtherDi.inject(someInjectable)).toBe('undefined');
  });

  it('given everything but overrides is purged, when MobX is registered again, the members work', () => {
    di.purgeAllButOverrides();

    registerMobX(di);

    const someToken = getInjectionToken2({
      id: 'some-token',
      cardinality: 'zero-or-many',
    })();

    const observed = [];

    autorun(() => {
      observed.push(di.computedInjectMany(someToken)());
    });

    runInAction(() => {
      di.register(
        getInjectable2({
          id: 'some-contribution',
          injectionToken: someToken,
          instantiate: () => () => 'some-instance',
        }),
      );
    });

    expect(observed).toEqual([[], ['some-instance']]);
  });

  it('when MobX is registered again, does not throw', () => {
    expect(() => {
      registerMobX(di);
    }).not.toThrow();
  });
});
