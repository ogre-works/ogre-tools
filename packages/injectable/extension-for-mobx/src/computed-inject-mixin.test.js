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

import {
  computedInjectManyForBound2,
  computedInjectManyWithMetaForBound2,
  computedInjectMaybeForBound2,
  computedInjectMaybeWithMetaForBound2,
} from './computedInjectForBound';

import { registerMobX } from './registerMobx';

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
            many: computedInjectManyForBound2(di, someToken),
            manyWithMeta: computedInjectManyWithMetaForBound2(di, someToken),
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
      const observed = observe(() => di.inject(consumerIn.scope).manyWithMeta());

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
          computedInjectManyForBound2(di, someToken) ===
          computedInjectManyForBound2(di, someToken),
      });

      di.register(someInjectable);

      expect(di.inject(someInjectable)).toBe(true);
    });

    it('the helper that is injected refuses the token, telling what to use', () => {
      const getMany = di.inject2(computedInjectMany2InjectionToken)(someToken);

      expect(() => getMany()).toThrow(
        'Tried to inject "some-token" reactively, but it is bound to scope, and the helpers that are injected know no scope. Use computedInjectManyForBound2 or computedInjectMaybeForBound2, or their with-meta variants, with the di of the injecting party.',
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
        instantiate: di => () => computedInjectManyForBound2(di, someToken),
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
          maybe: computedInjectMaybeForBound2(di, someToken),
          maybeWithMeta: computedInjectMaybeWithMetaForBound2(di, someToken),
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
