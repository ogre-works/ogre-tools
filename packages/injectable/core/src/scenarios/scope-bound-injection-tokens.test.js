import createContainer from '../dependency-injection-container/createContainer';
import getInjectable2 from '../getInjectable2/getInjectable2';
import { getInjectionToken2 } from '../getInjectionToken2/getInjectionToken2';
import {
  deregistrationCallbackToken,
  deregistrationDecoratorToken,
  injectionDecoratorToken,
  instancePurgeCallbackToken,
  instantiationDecoratorToken,
  preInjectCallbackToken,
  registrationCallbackToken,
  registrationDecoratorToken,
} from '../dependency-injection-container/tokens';

// A scope is an injectable that registers others: what it registers is in it.
const getScope = (id, ...toBeRegistered) =>
  getInjectable2({
    id,
    instantiate: di => () => di.register(...toBeRegistered),
  });

describe('scope-bound-injection-tokens', () => {
  let di;

  beforeEach(() => {
    di = createContainer('some-container');
  });

  describe('given a token of one bound to scope, and two scopes each contributing to it and consuming it', () => {
    let someToken;
    let someConsumer;
    let someOtherConsumer;

    beforeEach(() => {
      someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
        boundToScope: true,
      })();

      const contributionOf = instance =>
        getInjectable2({
          id: 'some-contribution',
          instantiate: () => () => instance,
          injectionToken: someToken,
        });

      const consumer = () =>
        getInjectable2({
          id: 'some-consumer',
          consumptions: [someToken],
          instantiate: di => () => di.inject(someToken)(),
        });

      someConsumer = consumer();
      someOtherConsumer = consumer();

      const someScope = getScope(
        'some-scope',
        contributionOf('some-instance'),
        someConsumer,
      );

      const someOtherScope = getScope(
        'some-other-scope',
        contributionOf('some-other-instance'),
        someOtherConsumer,
      );

      di.register(someScope, someOtherScope);
      di.inject(someScope);
      di.inject(someOtherScope);
    });

    it('a consumer in a scope gets the contribution of its scope', () => {
      expect(di.inject(someConsumer)).toBe('some-instance');
    });

    it('a consumer in the other scope gets the contribution of the other scope', () => {
      expect(di.inject(someOtherConsumer)).toBe('some-other-instance');
    });

    it('when injected from outside the scopes, throws as for a token nothing is registered for', () => {
      expect(() => di.inject(someToken)).toThrow(
        'Tried to inject non-registered injectable "some-token" from "some-container".',
      );
    });

    it('when injected many from outside the scopes, there is nothing', () => {
      expect(di.injectMany(someToken)).toEqual([]);
    });

    it('from outside the scopes, has no registrations', () => {
      expect(di.hasRegistrations(someToken)).toBe(false);
    });

    it('from outside the scopes, the number of registrations is zero', () => {
      expect(di.getNumberOfRegistrations(someToken)).toBe(0);
    });

    it('validates', () => {
      expect(() => di.validate()).not.toThrow();
    });

    it('given a consumer outside the scopes, does not validate', () => {
      di.register(
        getInjectable2({
          id: 'some-outsider',
          consumptions: [someToken],
          instantiate: di => () => di.inject(someToken)(),
        }),
      );

      expect(() => di.validate()).toThrow(
        'Injectable "some-outsider" consumes injection token "some-token" with cardinality "one", but it has no registrations.',
      );
    });
  });

  describe('given a token of one bound to scope, and a scope contributing to it', () => {
    let someToken;
    let getContribution;

    beforeEach(() => {
      someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
        boundToScope: true,
      })();

      getContribution = id =>
        getInjectable2({
          id,
          instantiate: () => () => id,
          injectionToken: someToken,
        });
    });

    it('a consumer in a scope within the scope gets the contribution', () => {
      const someConsumer = getInjectable2({
        id: 'some-consumer',
        consumptions: [someToken],
        instantiate: di => () => di.inject(someToken)(),
      });

      const someInnerScope = getScope('some-inner-scope', someConsumer);

      const someScope = getScope(
        'some-scope',
        getContribution('some-contribution'),
        someInnerScope,
      );

      di.register(someScope);
      di.inject(someScope);
      di.inject(someInnerScope);

      expect(di.inject(someConsumer)).toBe('some-contribution');
    });

    it('the scope itself gets the contribution', () => {
      const someScope = getInjectable2({
        id: 'some-scope',
        consumptions: [someToken],

        instantiate: di => () => {
          di.register(getContribution('some-contribution'));

          return di.inject(someToken)();
        },
      });

      di.register(someScope);

      expect(di.inject(someScope)).toBe('some-contribution');
    });

    it('a consumer in a scope beside the scope does not get the contribution', () => {
      const someConsumer = getInjectable2({
        id: 'some-consumer',
        consumptions: [someToken],
        instantiate: di => () => di.inject(someToken)(),
      });

      const someScope = getScope(
        'some-scope',
        getContribution('some-contribution'),
      );

      const someOtherScope = getScope('some-other-scope', someConsumer);

      di.register(someScope, someOtherScope);
      di.inject(someScope);
      di.inject(someOtherScope);

      expect(() => di.inject(someConsumer)).toThrow(
        'Tried to inject non-registered injectable "some-token" from "some-other-scope:some-consumer".',
      );
    });

    it('when a scope within the scope contributes too, throws for the cardinality', () => {
      const someInnerScope = getScope(
        'some-inner-scope',
        getContribution('some-inner-contribution'),
      );

      const someScope = getScope(
        'some-scope',
        getContribution('some-contribution'),
        someInnerScope,
      );

      di.register(someScope);
      di.inject(someScope);

      expect(() => di.inject(someInnerScope)).toThrow(
        'Tried to register injectable "some-scope:some-inner-scope:some-inner-contribution" with injection token "some-token", but its cardinality "one" allows at most one registration and "some-scope:some-contribution" is already registered.',
      );
    });

    it('when the container contributes too, throws for the cardinality', () => {
      const someScope = getScope(
        'some-scope',
        getContribution('some-contribution'),
      );

      di.register(someScope);
      di.inject(someScope);

      expect(() =>
        di.register(getContribution('some-contribution-of-container')),
      ).toThrow(
        'Tried to register injectable "some-contribution-of-container" with injection token "some-token", but its cardinality "one" allows at most one registration and "some-scope:some-contribution" is already registered.',
      );
    });

    it('given the container contributes, everything gets the contribution of the container', () => {
      const someConsumer = getInjectable2({
        id: 'some-consumer',
        consumptions: [someToken],
        instantiate: di => () => di.inject(someToken)(),
      });

      const someScope = getScope('some-scope', someConsumer);

      di.register(getContribution('some-contribution-of-container'), someScope);
      di.inject(someScope);

      expect([di.inject(someConsumer), di.inject(someToken)]).toEqual([
        'some-contribution-of-container',
        'some-contribution-of-container',
      ]);
    });

    it('when the contribution is deregistered, a consumer in the scope no longer gets it', () => {
      const someContribution = getContribution('some-contribution');

      const someConsumer = getInjectable2({
        id: 'some-consumer',
        consumptions: [someToken],
        transient: true,
        instantiate: di => () => di.injectMany(someToken)(),
      });

      const someScope = getScope('some-scope', someContribution, someConsumer);

      di.register(someScope);
      di.inject(someScope);
      di.deregister(someContribution);

      expect(di.inject(someConsumer)).toEqual([]);
    });
  });

  describe('given a token of many bound to scope, contributed to by the container, a scope, a scope within it and a scope beside it', () => {
    let someToken;
    let consumerIn;

    beforeEach(() => {
      someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'zero-or-many',
        boundToScope: true,
      })();

      const getContribution = id =>
        getInjectable2({
          id,
          instantiate: () => () => id,
          injectionToken: someToken,
        });

      const getConsumer = () =>
        getInjectable2({
          id: 'some-consumer',
          consumptions: [someToken],
          instantiate: di => () => di.injectMany(someToken)(),
        });

      consumerIn = {
        scope: getConsumer(),
        innerScope: getConsumer(),
        otherScope: getConsumer(),
      };

      const someInnerScope = getScope(
        'some-inner-scope',
        getContribution('contribution-of-inner-scope'),
        consumerIn.innerScope,
      );

      const someScope = getScope(
        'some-scope',
        getContribution('contribution-of-scope'),
        consumerIn.scope,
        someInnerScope,
      );

      const someOtherScope = getScope(
        'some-other-scope',
        getContribution('contribution-of-other-scope'),
        consumerIn.otherScope,
      );

      di.register(
        getContribution('contribution-of-container'),
        someScope,
        someOtherScope,
      );

      di.inject(someScope);
      di.inject(someInnerScope);
      di.inject(someOtherScope);
    });

    it('a consumer in the scope gets the contributions of the container and of the scope', () => {
      expect(di.inject(consumerIn.scope)).toEqual([
        'contribution-of-container',
        'contribution-of-scope',
      ]);
    });

    it('a consumer in the scope within gets the contributions of the container, the scope and the scope within', () => {
      expect(di.inject(consumerIn.innerScope)).toEqual([
        'contribution-of-container',
        'contribution-of-scope',
        'contribution-of-inner-scope',
      ]);
    });

    it('a consumer in the scope beside gets the contributions of the container and of the scope beside', () => {
      expect(di.inject(consumerIn.otherScope)).toEqual([
        'contribution-of-container',
        'contribution-of-other-scope',
      ]);
    });

    it('from the container, there is only the contribution of the container', () => {
      expect(di.injectMany(someToken)).toEqual(['contribution-of-container']);
    });

    it('from the container with meta, there is only the contribution of the container', () => {
      expect(di.injectManyWithMeta(someToken)).toEqual([
        {
          instance: 'contribution-of-container',
          meta: { id: 'contribution-of-container' },
        },
      ]);
    });
  });

  describe('given a family of tokens bound to scope, and two scopes each contributing to a specific token of it', () => {
    let someToken;
    let someConsumer;

    beforeEach(() => {
      someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'zero-or-many',
        boundToScope: true,
      })(specifier =>
        getInjectionToken2({
          id: specifier,
          speciality: specifier,
          cardinality: 'one',
        })(),
      );

      const getContribution = instance =>
        getInjectable2({
          id: 'some-contribution',
          instantiate: () => () => instance,
          injectionToken: someToken.for('some-specifier'),
        });

      someConsumer = getInjectable2({
        id: 'some-consumer',
        consumptions: [someToken],

        instantiate: di => () => ({
          specific: di.inject(someToken.for('some-specifier'))(),
          general: di.injectMany(someToken)(),
        }),
      });

      const someScope = getScope(
        'some-scope',
        getContribution('some-instance'),
        someConsumer,
      );

      const someOtherScope = getScope(
        'some-other-scope',
        getContribution('some-other-instance'),
      );

      di.register(someScope, someOtherScope);
      di.inject(someScope);
      di.inject(someOtherScope);
    });

    it('a specific token is bound to scope as well', () => {
      expect(someToken.for('some-specifier').boundToScope).toBe(true);
    });

    it('a consumer in a scope gets the contribution of its scope, by the specific token and by the general', () => {
      expect(di.inject(someConsumer)).toEqual({
        specific: 'some-instance',
        general: ['some-instance'],
      });
    });

    it('from outside the scopes, there is nothing by the specific token', () => {
      expect(di.injectMany(someToken.for('some-specifier'))).toEqual([]);
    });
  });

  describe('given a token bound to scope, contributed to by two scopes, and decorators of instantiation targeting the token', () => {
    let someToken;
    let consumerIn;

    beforeEach(() => {
      someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
        boundToScope: true,
      })();

      const getContribution = instance =>
        getInjectable2({
          id: 'some-contribution',
          instantiate: () => () => instance,
          injectionToken: someToken,
        });

      const getDecorator = (id, decoration) =>
        getInjectable2({
          id,
          injectionToken: instantiationDecoratorToken.for(someToken),

          instantiate: () => () => toBeDecorated => di => {
            const decorated = toBeDecorated(di);

            return () => `${decoration}(${decorated()})`;
          },
        });

      const getConsumer = () =>
        getInjectable2({
          id: 'some-consumer',
          consumptions: [someToken],
          instantiate: di => () => di.inject(someToken)(),
        });

      consumerIn = { scope: getConsumer(), otherScope: getConsumer() };

      const someScope = getScope(
        'some-scope',
        getContribution('some-instance'),
        getDecorator('decorator-of-scope', 'decorated-by-scope'),
        consumerIn.scope,
      );

      const someOtherScope = getScope(
        'some-other-scope',
        getContribution('some-other-instance'),
        consumerIn.otherScope,
      );

      di.register(
        getDecorator('decorator-of-container', 'decorated-by-container'),
        someScope,
        someOtherScope,
      );

      di.inject(someScope);
      di.inject(someOtherScope);
    });

    it('the contribution of the scope with a decorator is decorated by the decorator of the container and by that of its scope, in the order they were registered', () => {
      expect(di.inject(consumerIn.scope)).toBe(
        'decorated-by-scope(decorated-by-container(some-instance))',
      );
    });

    it('the contribution of the other scope is decorated only by the decorator of the container', () => {
      expect(di.inject(consumerIn.otherScope)).toBe(
        'decorated-by-container(some-other-instance)',
      );
    });
  });

  describe('given a token bound to scope, and a decorator of instantiation in a scope targeting a tag of the contributions', () => {
    it('only the contribution of the scope of the decorator is decorated', () => {
      const someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
        boundToScope: true,
      })();

      const getContribution = instance =>
        getInjectable2({
          id: 'some-contribution',
          instantiate: () => () => instance,
          injectionToken: someToken,
          tags: ['some-tag'],
        });

      const getConsumer = () =>
        getInjectable2({
          id: 'some-consumer',
          consumptions: [someToken],
          instantiate: di => () => di.inject(someToken)(),
        });

      const consumerIn = { scope: getConsumer(), otherScope: getConsumer() };

      const someScope = getScope(
        'some-scope',
        getContribution('some-instance'),
        consumerIn.scope,

        getInjectable2({
          id: 'some-decorator',
          injectionToken: instantiationDecoratorToken.for('some-tag'),

          instantiate: () => () => toBeDecorated => di => {
            const decorated = toBeDecorated(di);

            return () => `decorated(${decorated()})`;
          },
        }),
      );

      const someOtherScope = getScope(
        'some-other-scope',
        getContribution('some-other-instance'),
        consumerIn.otherScope,
      );

      di.register(someScope, someOtherScope);
      di.inject(someScope);
      di.inject(someOtherScope);

      expect([
        di.inject(consumerIn.scope),
        di.inject(consumerIn.otherScope),
      ]).toEqual(['decorated(some-instance)', 'some-other-instance']);
    });
  });

  describe('given a token bound to scope, and decorators of registration and deregistration targeting the token, in a scope and in the container', () => {
    let seen;
    let contributionOf;
    let someOtherScope;

    beforeEach(() => {
      seen = [];

      const someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
        boundToScope: true,
      })();

      const getContribution = () =>
        getInjectable2({
          id: 'some-contribution',
          instantiate: () => () => 'irrelevant',
          injectionToken: someToken,
        });

      contributionOf = {
        scope: getContribution(),
        otherScope: getContribution(),
      };

      const getDecorator = (id, decoratorToken) =>
        getInjectable2({
          id,
          injectionToken: decoratorToken.for(someToken),

          instantiate: () => () => toBeDecorated => injectable => {
            seen.push(id);

            toBeDecorated(injectable);
          },
        });

      const someScope = getInjectable2({
        id: 'some-scope',

        instantiate: di => () => {
          di.register(
            getDecorator('registration-in-scope', registrationDecoratorToken),

            getDecorator(
              'deregistration-in-scope',
              deregistrationDecoratorToken,
            ),
          );

          di.register(contributionOf.scope);
        },
      });

      someOtherScope = getScope('some-other-scope', contributionOf.otherScope);

      di.register(
        getDecorator('registration-in-container', registrationDecoratorToken),

        getDecorator(
          'deregistration-in-container',
          deregistrationDecoratorToken,
        ),

        someScope,
        someOtherScope,
      );

      di.inject(someScope);
    });

    it('registering the contribution of the scope with decorators is decorated by those of its scope and of the container', () => {
      expect(seen).toEqual([
        'registration-in-scope',
        'registration-in-container',
      ]);
    });

    it('registering the contribution of the other scope is decorated only by that of the container', () => {
      seen.length = 0;

      di.inject(someOtherScope);

      expect(seen).toEqual(['registration-in-container']);
    });

    it('deregistering the contribution of the scope with decorators is decorated by those of its scope and of the container', () => {
      seen.length = 0;

      di.deregister(contributionOf.scope);

      expect(seen).toEqual([
        'deregistration-in-scope',
        'deregistration-in-container',
      ]);
    });

    it('deregistering the contribution of the other scope is decorated only by that of the container', () => {
      di.inject(someOtherScope);
      seen.length = 0;

      di.deregister(contributionOf.otherScope);

      expect(seen).toEqual(['deregistration-in-container']);
    });
  });

  describe('given a token bound to scope and a token that is not, and callbacks of registration and deregistration in a scope, in a scope beside it and in the container', () => {
    let seen;
    let someScope;
    let someBoundContribution;
    let someOtherContribution;

    beforeEach(() => {
      seen = [];

      const someBoundToken = getInjectionToken2({
        id: 'some-bound-token',
        cardinality: 'zero-or-many',
        boundToScope: true,
      })();

      const someOtherToken = getInjectionToken2({
        id: 'some-other-token',
        cardinality: 'zero-or-many',
      })();

      someBoundContribution = getInjectable2({
        id: 'some-bound-contribution',
        instantiate: () => () => 'irrelevant',
        injectionToken: someBoundToken,
      });

      someOtherContribution = getInjectable2({
        id: 'some-other-contribution',
        instantiate: () => () => 'irrelevant',
        injectionToken: someOtherToken,
      });

      const getCallbacks = where => [
        getInjectable2({
          id: 'some-registration-callback',
          injectionToken: registrationCallbackToken,

          instantiate: () => () => injectable => {
            seen.push(`${where} told of registering ${injectable.id}`);
          },
        }),

        getInjectable2({
          id: 'some-deregistration-callback',
          injectionToken: deregistrationCallbackToken,

          instantiate: () => () => injectable => {
            seen.push(`${where} told of deregistering ${injectable.id}`);
          },
        }),
      ];

      someScope = getInjectable2({
        id: 'some-scope',

        instantiate: di => () => {
          di.register(...getCallbacks('scope'));

          return () => {
            seen.length = 0;
            di.register(someBoundContribution, someOtherContribution);
          };
        },
      });

      const someScopeBeside = getScope(
        'some-scope-beside',
        ...getCallbacks('scope beside'),
      );

      di.register(...getCallbacks('container'), someScope, someScopeBeside);
      di.inject(someScopeBeside);
      di.inject(someScope)();
    });

    it('registering in the scope, the contribution to the token bound to scope is told of to the scope and to the container, and the other to all', () => {
      expect(seen).toEqual([
        'container told of registering some-bound-contribution',
        'scope told of registering some-bound-contribution',
        'container told of registering some-other-contribution',
        'scope beside told of registering some-other-contribution',
        'scope told of registering some-other-contribution',
      ]);
    });

    it('deregistering in the scope, the contribution to the token bound to scope is told of to the scope and to the container, and the other to all', () => {
      seen.length = 0;

      di.deregister(someBoundContribution, someOtherContribution);

      expect(seen).toEqual([
        'container told of deregistering some-bound-contribution',
        'scope told of deregistering some-bound-contribution',
        'container told of deregistering some-other-contribution',
        'scope beside told of deregistering some-other-contribution',
        'scope told of deregistering some-other-contribution',
      ]);
    });
  });

  describe('given a token bound to scope with keyed contributions in two scopes, and callbacks of instance purge targeting the token, in a scope and in the container', () => {
    it('purging the instances of a contribution calls back only those the contribution is in the scope of', () => {
      const seen = [];

      const someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
        boundToScope: true,
      })();

      const getContribution = () =>
        getInjectable2({
          id: 'some-contribution',
          instantiate: () => key => ({ key }),
          injectionToken: someToken,
        });

      const contributionOf = {
        scope: getContribution(),
        otherScope: getContribution(),
      };

      const getCallback = where =>
        getInjectable2({
          id: 'some-purge-callback',
          injectionToken: instancePurgeCallbackToken.for(someToken),

          instantiate:
            () =>
            () =>
            ({ instance }) =>
            () => {
              seen.push(`${where} told of purging ${instance.key}`);
            },
        });

      const someScope = getScope(
        'some-scope',
        contributionOf.scope,
        getCallback('scope'),
      );

      const someOtherScope = getScope(
        'some-other-scope',
        contributionOf.otherScope,
      );

      di.register(getCallback('container'), someScope, someOtherScope);
      di.inject(someScope);
      di.inject(someOtherScope);
      di.inject(contributionOf.scope, 'key-in-scope');
      di.inject(contributionOf.otherScope, 'key-in-other-scope');

      di.purge(contributionOf.scope);
      di.purge(contributionOf.otherScope);

      expect(seen).toEqual([
        'container told of purging key-in-scope',
        'scope told of purging key-in-scope',
        'container told of purging key-in-other-scope',
      ]);
    });
  });

  describe('given a token of many bound to scope contributed to by the container, and decorators of injection and callbacks of pre-inject targeting the token, in a scope and in the container', () => {
    let seen;
    let someToken;
    let consumerIn;

    beforeEach(() => {
      seen = [];

      someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'zero-or-many',
        boundToScope: true,
      })();

      const getDecorator = where =>
        getInjectable2({
          id: 'some-injection-decorator',
          injectionToken: injectionDecoratorToken.for(someToken),

          instantiate:
            () =>
            () =>
            toBeDecorated =>
            (...params) =>
              `${where}(${toBeDecorated(...params)})`,
        });

      const getCallback = where =>
        getInjectable2({
          id: 'some-pre-inject-callback',
          injectionToken: preInjectCallbackToken.for(someToken),

          instantiate: () => () => (alias, kind, injectingParty) => {
            seen.push(`${where} told of ${kind} from ${injectingParty.id}`);
          },
        });

      const getConsumer = id =>
        getInjectable2({
          id,
          consumptions: [someToken],
          instantiate: di => () => di.injectMany(someToken)(),
        });

      consumerIn = {
        scope: getConsumer('consumer-in-scope'),
        otherScope: getConsumer('consumer-in-other-scope'),
      };

      const someScope = getScope(
        'some-scope',
        getDecorator('decorated-by-scope'),
        getCallback('scope'),
        consumerIn.scope,
      );

      const someOtherScope = getScope(
        'some-other-scope',
        consumerIn.otherScope,
      );

      di.register(
        getInjectable2({
          id: 'some-contribution',
          instantiate: () => () => 'some-instance',
          injectionToken: someToken,
        }),

        getDecorator('decorated-by-container'),
        getCallback('container'),
        someScope,
        someOtherScope,
      );

      di.inject(someScope);
      di.inject(someOtherScope);
    });

    it('what a consumer in the scope gets is decorated by the decorator of its scope and by that of the container', () => {
      expect(di.inject(consumerIn.scope)).toEqual([
        'decorated-by-scope(decorated-by-container(some-instance))',
      ]);
    });

    it('what a consumer in the other scope gets is decorated only by the decorator of the container', () => {
      expect(di.inject(consumerIn.otherScope)).toEqual([
        'decorated-by-container(some-instance)',
      ]);
    });

    it('what is got from the container is decorated only by the decorator of the container', () => {
      expect(di.injectMany(someToken)).toEqual([
        'decorated-by-container(some-instance)',
      ]);
    });

    it('an inject from the scope is told of to the callback of its scope and to that of the container', () => {
      di.inject(consumerIn.scope);

      expect(seen).toEqual([
        'container told of injectMany from consumer-in-scope',
        'scope told of injectMany from consumer-in-scope',
      ]);
    });

    it('an inject from the other scope is told of only to the callback of the container', () => {
      di.inject(consumerIn.otherScope);

      expect(seen).toEqual([
        'container told of injectMany from consumer-in-other-scope',
      ]);
    });
  });

  describe('given a token of one bound to scope, contributed to in a scope, and an override of the consumer in it', () => {
    it('the override gets the contribution of the scope of what it stands in for', () => {
      const someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
        boundToScope: true,
      })();

      const someConsumer = getInjectable2({
        id: 'some-consumer',
        consumptions: [someToken],
        instantiate: () => () => 'irrelevant',
      });

      const someScope = getScope(
        'some-scope',

        getInjectable2({
          id: 'some-contribution',
          instantiate: () => () => 'some-instance',
          injectionToken: someToken,
        }),

        someConsumer,
      );

      di.register(someScope);
      di.inject(someScope);

      di.override2(
        someConsumer,
        di => () => `overridden(${di.inject(someToken)()})`,
      );

      expect(di.inject(someConsumer)).toBe('overridden(some-instance)');
    });
  });
});
