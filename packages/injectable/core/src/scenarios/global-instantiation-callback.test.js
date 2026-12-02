import createContainer from '../dependency-injection-container/createContainer';
import getInjectable from '../getInjectable/getInjectable';
import getInjectable2 from '../getInjectable2/getInjectable2';
import lifecycleEnum from '../dependency-injection-container/lifecycleEnum';
import { instantiationDecoratorToken } from '../dependency-injection-container/tokens';
import { getInjectionToken2 } from '../getInjectionToken2/getInjectionToken2';

describe('global-instantiation-callback', () => {
  let di;

  beforeEach(() => {
    di = createContainer('test-container');
  });

  describe('given a global instantiation callback has been added', () => {
    let callbackSpy;

    beforeEach(() => {
      callbackSpy = jest.fn().mockImplementation((id, proceed) => proceed());

      di.addGlobalInstantiationCallback(callbackSpy);
    });

    describe('given some injectable1 has been registered', () => {
      let someInjectable;

      beforeEach(() => {
        someInjectable = getInjectable({
          id: 'some-id',
          instantiate: () => 10,
        });

        di.register(someInjectable);
      });

      describe('when injecting that injectable', () => {
        let value;

        beforeEach(() => {
          value = di.inject(someInjectable);
        });

        it('calls the callback with only the id and a proceed', () => {
          expect(callbackSpy).toHaveBeenCalledWith(
            'some-id',
            expect.any(Function),
          );
        });

        it('returns the actual value from the instantiate', () => {
          expect(value).toBe(10);
        });

        it('when injecting again, does not call the callback again', () => {
          callbackSpy.mockClear();

          di.inject(someInjectable);

          expect(callbackSpy).not.toHaveBeenCalled();
        });
      });
    });

    describe('given some injectable2 has been registered', () => {
      let someInjectable;

      beforeEach(() => {
        someInjectable = getInjectable2({
          id: 'some-id',
          instantiate: () => () => 10,
        });

        di.register(someInjectable);
      });

      describe('when injecting that injectable', () => {
        let value;

        beforeEach(() => {
          value = di.inject(someInjectable);
        });

        it('calls the callback with only the id and a proceed', () => {
          expect(callbackSpy).toHaveBeenCalledWith(
            'some-id',
            expect.any(Function),
          );
        });

        it('returns the actual value from the instantiate', () => {
          expect(value).toBe(10);
        });

        it('when injecting again, does not call the callback again', () => {
          callbackSpy.mockClear();

          di.inject(someInjectable);

          expect(callbackSpy).not.toHaveBeenCalled();
        });
      });
    });

    describe('given some injectable1 has been registered in some namespace', () => {
      let someInjectable;

      beforeEach(() => {
        someInjectable = getInjectable({
          id: 'some-id',
          instantiate: () => 10,
        });

        const someNamespaceInjectable = getInjectable2({
          id: 'some-namespace',
          instantiate: di => () => di.register(someInjectable),
        });

        di.register(someNamespaceInjectable);
        di.inject(someNamespaceInjectable);
        callbackSpy.mockClear();
      });

      describe('when injecting that injectable', () => {
        let value;

        beforeEach(() => {
          value = di.inject(someInjectable);
        });

        it('injects the instance', () => {
          expect(value).toBe(10);
        });

        it('calls the callback with the namespaced id', () => {
          expect(callbackSpy).toHaveBeenCalledWith(
            'some-namespace:some-id',
            expect.any(Function),
          );
        });
      });

      describe('given the injectable is overridden, when injecting it', () => {
        let value;

        beforeEach(() => {
          di.override(someInjectable, () => 20);

          value = di.inject(someInjectable);
        });

        it('injects the override', () => {
          expect(value).toBe(20);
        });

        it('still calls the callback with the namespaced id', () => {
          expect(callbackSpy).toHaveBeenCalledWith(
            'some-namespace:some-id',
            expect.any(Function),
          );
        });
      });
    });

    describe('given some injectable2 has been registered in some namespace', () => {
      let someInjectable;

      beforeEach(() => {
        someInjectable = getInjectable2({
          id: 'some-id',
          instantiate: () => () => 10,
        });

        const someNamespaceInjectable = getInjectable2({
          id: 'some-namespace',
          instantiate: di => () => di.register(someInjectable),
        });

        di.register(someNamespaceInjectable);
        di.inject(someNamespaceInjectable);
        callbackSpy.mockClear();
      });

      describe('when injecting that injectable', () => {
        let value;

        beforeEach(() => {
          value = di.inject(someInjectable);
        });

        it('injects the instance', () => {
          expect(value).toBe(10);
        });

        it('calls the callback with the namespaced id', () => {
          expect(callbackSpy).toHaveBeenCalledWith(
            'some-namespace:some-id',
            expect.any(Function),
          );
        });
      });

      describe('given the injectable is overridden, when injecting it', () => {
        let value;

        beforeEach(() => {
          di.override2(someInjectable, () => () => 20);

          value = di.inject(someInjectable);
        });

        it('injects the override', () => {
          expect(value).toBe(20);
        });

        it('still calls the callback with the namespaced id', () => {
          expect(callbackSpy).toHaveBeenCalledWith(
            'some-namespace:some-id',
            expect.any(Function),
          );
        });
      });
    });

    describe('given an injectable taking instantiation parameters', () => {
      let someInjectable;

      beforeEach(() => {
        someInjectable = getInjectable({
          id: 'some-id',

          lifecycle: lifecycleEnum.keyedSingleton({
            getInstanceKey: (di, key) => key,
          }),

          instantiate: (di, key) => `instance-for-${key}`,
        });

        di.register(someInjectable);
      });

      describe('when injecting with some key', () => {
        let value;

        beforeEach(() => {
          value = di.inject(someInjectable, 'some-key');
        });

        it('instantiates with the key', () => {
          expect(value).toBe('instance-for-some-key');
        });

        it('does not pass the key to the callback', () => {
          expect(callbackSpy).toHaveBeenCalledWith(
            'some-id',
            expect.any(Function),
          );
        });

        it('when injecting with the same key again, does not call the callback', () => {
          callbackSpy.mockClear();

          di.inject(someInjectable, 'some-key');

          expect(callbackSpy).not.toHaveBeenCalled();
        });

        it('when injecting with some other key, calls the callback once', () => {
          callbackSpy.mockClear();

          di.inject(someInjectable, 'some-other-key');

          expect(callbackSpy).toHaveBeenCalledTimes(1);
        });
      });
    });

    it('given an injectable injecting a dependency, calls the callback for both, the injectable first', () => {
      const someDependency = getInjectable({
        id: 'some-dependency',
        instantiate: () => 10,
      });

      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: di => di.inject(someDependency) + 1,
      });

      di.register(someInjectable, someDependency);

      di.inject(someInjectable);

      expect(callbackSpy.mock.calls.map(call => call[0])).toEqual([
        'some-id',
        'some-dependency',
      ]);
    });

    describe('given an injectable2 with a param and a dependency', () => {
      let someInjectable;

      beforeEach(() => {
        const someDependency = getInjectable2({
          id: 'some-dependency',
          instantiate: () => () => 'some-dependency-value',
        });

        someInjectable = getInjectable2({
          id: 'some-id',
          lifecycle: lifecycleEnum.transient,

          instantiate: di => param => `${di.inject(someDependency)()}-${param}`,
        });

        di.register(someInjectable, someDependency);
      });

      describe('when injecting with a param', () => {
        let value;

        beforeEach(() => {
          value = di.inject(someInjectable, 'some-param');
        });

        it('instantiates with the dependency and the param', () => {
          expect(value).toBe('some-dependency-value-some-param');
        });

        it('does not pass the param to the callback', () => {
          expect(callbackSpy).toHaveBeenCalledWith(
            'some-id',
            expect.any(Function),
          );
        });
      });
    });

    describe('given an injectable2 of the default lifecycle taking a param has been injected with some param', () => {
      let someInjectable;

      beforeEach(() => {
        someInjectable = getInjectable2({
          id: 'some-id',
          instantiate: () => param => `instance-for-${param}`,
        });

        di.register(someInjectable);
        di.inject(someInjectable, 'some-param');
        callbackSpy.mockClear();
      });

      it('when injecting with the same param again, does not call the callback', () => {
        di.inject(someInjectable, 'some-param');

        expect(callbackSpy).not.toHaveBeenCalled();
      });

      it('when injecting with some other param, calls the callback once', () => {
        di.inject(someInjectable, 'some-other-param');

        expect(callbackSpy).toHaveBeenCalledTimes(1);
      });
    });

    describe('given an injectable2 of the default lifecycle has been injected without params', () => {
      let someInjectable;

      beforeEach(() => {
        someInjectable = getInjectable2({
          id: 'some-id',
          instantiate: () => param => `instance-for-${param}`,
        });

        di.register(someInjectable);
        di.inject(someInjectable);
        callbackSpy.mockClear();
      });

      describe('when injecting it with a param', () => {
        beforeEach(() => {
          di.inject(someInjectable, 'some-param');
        });

        it('calls the callback once', () => {
          expect(callbackSpy).toHaveBeenCalledTimes(1);
        });

        it('when injecting it again without params, does not call the callback, as that instance is still remembered', () => {
          callbackSpy.mockClear();

          di.inject(someInjectable);

          expect(callbackSpy).not.toHaveBeenCalled();
        });
      });
    });

    describe('given an injectable whose instance is undefined', () => {
      let someInjectable;

      beforeEach(() => {
        someInjectable = getInjectable({
          id: 'some-id',
          instantiate: () => undefined,
        });

        di.register(someInjectable);
      });

      it('when injecting it, does not throw, as it was instantiated', () => {
        expect(() => di.inject(someInjectable)).not.toThrow();
      });

      it('given it has been injected, when injecting it again, calls the callback again, as an instance that is undefined is not remembered', () => {
        di.inject(someInjectable);

        callbackSpy.mockClear();

        di.inject(someInjectable);

        expect(callbackSpy).toHaveBeenCalledTimes(1);
      });
    });

    it('given an injectable whose instance is false has been injected, when injecting it again, does not call the callback, as the instance is remembered', () => {
      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => false,
      });

      di.register(someInjectable);
      di.inject(someInjectable);
      callbackSpy.mockClear();

      di.inject(someInjectable);

      expect(callbackSpy).not.toHaveBeenCalled();
    });

    it('given a token bound to scope, and a scope contributing to it and consuming it, when the consumer injects the token, calls the callback with the namespaced id of the contribution', () => {
      const someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
        boundToScope: true,
      })();

      const someContribution = getInjectable2({
        id: 'some-contribution',
        injectionToken: someToken,
        instantiate: () => () => 'some-instance',
      });

      const someConsumer = getInjectable2({
        id: 'some-consumer',
        consumptions: [someToken],
        instantiate: di => () => di.inject(someToken)(),
      });

      const someScope = getInjectable2({
        id: 'some-scope',
        instantiate: di => () => di.register(someContribution, someConsumer),
      });

      di.register(someScope);
      di.inject(someScope);
      callbackSpy.mockClear();

      di.inject(someConsumer);

      expect(callbackSpy).toHaveBeenCalledWith(
        'some-scope:some-contribution',
        expect.any(Function),
      );
    });

    it('when injecting from another container, does not call the callback, as it was added to this one', () => {
      const someOtherDi = createContainer('some-other-container');

      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 10,
      });

      someOtherDi.register(someInjectable);
      someOtherDi.inject(someInjectable);

      expect(callbackSpy).not.toHaveBeenCalled();
    });

    it('given a transient injectable has been injected, when injecting it again, calls the callback again', () => {
      const someInjectable = getInjectable({
        id: 'some-id',
        lifecycle: lifecycleEnum.transient,
        instantiate: () => ({}),
      });

      di.register(someInjectable);
      di.inject(someInjectable);
      callbackSpy.mockClear();

      di.inject(someInjectable);

      expect(callbackSpy).toHaveBeenCalledTimes(1);
    });

    it('given an injectable has been injected and purged, when injecting it again, calls the callback again, as callbacks stay through purges', () => {
      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 10,
      });

      di.register(someInjectable);
      di.inject(someInjectable);
      di.purge(someInjectable);
      callbackSpy.mockClear();

      di.inject(someInjectable);

      expect(callbackSpy).toHaveBeenCalledTimes(1);
    });

    it('given all but overrides has been purged, when injecting an injectable registered after it, calls the callback, as callbacks stay through purges', () => {
      di.purgeAllButOverrides();

      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 10,
      });

      di.register(someInjectable);
      di.inject(someInjectable);

      expect(callbackSpy).toHaveBeenCalledWith('some-id', expect.any(Function));
    });

    it('when injecting many with meta, calls the callback with the id of what is instantiated', () => {
      const someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'zero-or-many',
      })();

      const someInjectable = getInjectable2({
        id: 'some-id',
        injectionToken: someToken,
        instantiate: () => () => 10,
      });

      di.register(someInjectable);
      di.injectManyWithMeta(someToken);

      expect(callbackSpy).toHaveBeenCalledWith('some-id', expect.any(Function));
    });
  });

  it('when adding a global instantiation callback that is not a function, throws', () => {
    const someDi = createContainer('some-container');

    expect(() => someDi.addGlobalInstantiationCallback('some-string')).toThrow(
      /^Tried to add a global instantiation callback in container "some-container", but what was given is not a function\.$/,
    );
  });

  describe('given adding undefined as a global instantiation callback has been refused, and a callback added after it', () => {
    let refusal;
    let callbackSpy;

    beforeEach(() => {
      refusal = errorOf(() => di.addGlobalInstantiationCallback(undefined));

      callbackSpy = jest.fn((id, proceed) => proceed());

      di.addGlobalInstantiationCallback(callbackSpy);
    });

    it('refused it as not a function', () => {
      expect(refusal?.message).toBe(
        'Tried to add a global instantiation callback in container "test-container", but what was given is not a function.',
      );
    });

    describe('when injecting', () => {
      let value;

      beforeEach(() => {
        const someInjectable = getInjectable({
          id: 'some-id',
          instantiate: () => 10,
        });

        di.register(someInjectable);

        value = di.inject(someInjectable);
      });

      it('injects the instance, as nothing was left of what was refused', () => {
        expect(value).toBe(10);
      });

      it('calls the callback once', () => {
        expect(callbackSpy).toHaveBeenCalledTimes(1);
      });
    });
  });

  it('given an injectable1 handing on what is named the adder in the di it is instantiated with, when injecting it, injects nothing, as only the container has the adder', () => {
    const someInjectable = getInjectable({
      id: 'some-id',
      instantiate: di => di.addGlobalInstantiationCallback,
    });

    di.register(someInjectable);

    expect(di.inject(someInjectable)).toBeUndefined();
  });

  it('given an injectable2 handing on what is named the adder in the di it is instantiated with, when injecting it, injects nothing, as only the container has the adder', () => {
    const someInjectable = getInjectable2({
      id: 'some-id',
      instantiate: di => () => di.addGlobalInstantiationCallback,
    });

    di.register(someInjectable);

    expect(di.inject(someInjectable)).toBeUndefined();
  });

  describe('given no global instantiation callback has been added', () => {
    it('when injecting an injectable1, instantiates normally', () => {
      const someInjectable = getInjectable({
        id: 'some-id',
        lifecycle: lifecycleEnum.transient,
        instantiate: (di, param) => `instance-${param}`,
      });

      di.register(someInjectable);

      expect(di.inject(someInjectable, 'some-param')).toBe(
        'instance-some-param',
      );
    });

    it('when injecting an injectable2, instantiates normally', () => {
      const someInjectable = getInjectable2({
        id: 'some-id',
        instantiate: () => param => `instance-${param}`,
      });

      di.register(someInjectable);

      expect(di.inject(someInjectable, 'some-param')).toBe(
        'instance-some-param',
      );
    });
  });

  describe('given a callback wrapping thrown errors with context', () => {
    beforeEach(() => {
      di.addGlobalInstantiationCallback((id, proceed) => {
        try {
          proceed();
        } catch (error) {
          throw new Error(
            `Error while instantiating "${id}": ${error.message}`,
          );
        }
      });
    });

    it('when injecting an injectable that throws, throws with the context', () => {
      const someInjectable = getInjectable({
        id: 'some-id',

        instantiate: () => {
          throw new Error('some-error');
        },
      });

      di.register(someInjectable);

      expect(() => di.inject(someInjectable)).toThrow(
        /^Error while instantiating "some-id": some-error$/,
      );
    });

    it('when injecting an injectable whose dependency throws, throws with the context of each', () => {
      const someDependency = getInjectable({
        id: 'some-dependency',

        instantiate: () => {
          throw new Error('some-error');
        },
      });

      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: di => di.inject(someDependency),
      });

      di.register(someInjectable, someDependency);

      expect(() => di.inject(someInjectable)).toThrow(
        /^Error while instantiating "some-id": Error while instantiating "some-dependency": some-error$/,
      );
    });

    it('given an instantiation decorator that throws when instantiated, when injecting the decorated injectable, throws with its context too', () => {
      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 10,
      });

      const someDecorator = getInjectable2({
        id: 'some-decorator',
        injectionToken: instantiationDecoratorToken.for(someInjectable),

        instantiate: () => () => {
          throw new Error('some-error');
        },
      });

      di.register(someDecorator, someInjectable);

      expect(() => di.inject(someInjectable)).toThrow(
        /^Error while instantiating "some-id": Error while instantiating "some-decorator": some-error$/,
      );
    });

    it('when injecting an injectable that does not throw, injects its instance', () => {
      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 10,
      });

      di.register(someInjectable);

      expect(di.inject(someInjectable)).toBe(10);
    });
  });

  describe('given multiple global instantiation callbacks', () => {
    let callOrder;

    beforeEach(() => {
      callOrder = [];

      const callbackFor = name => (id, proceed) => {
        callOrder.push(`${name}-before`);

        proceed();

        callOrder.push(`${name}-after`);
      };

      di.addGlobalInstantiationCallback(callbackFor('first'));
      di.addGlobalInstantiationCallback(callbackFor('second'));
      di.addGlobalInstantiationCallback(callbackFor('third'));
    });

    describe('when injecting', () => {
      let value;

      beforeEach(() => {
        const someInjectable = getInjectable({
          id: 'some-id',

          instantiate: () => {
            callOrder.push('instantiate');

            return 10;
          },
        });

        di.register(someInjectable);

        value = di.inject(someInjectable);
      });

      it('calls them with the first added outermost', () => {
        expect(callOrder).toEqual([
          'first-before',
          'second-before',
          'third-before',
          'instantiate',
          'third-after',
          'second-after',
          'first-after',
        ]);
      });

      it('injects the instance', () => {
        expect(value).toBe(10);
      });
    });
  });

  describe('given a callback added both before and after another', () => {
    let callOrder;
    let someInjectable;
    let disposeLastAdd;

    beforeEach(() => {
      callOrder = [];

      const callbackFor = name => (id, proceed) => {
        callOrder.push(`${name}-before`);

        proceed();

        callOrder.push(`${name}-after`);
      };

      const repeatedCallback = callbackFor('repeated');

      di.addGlobalInstantiationCallback(repeatedCallback);
      di.addGlobalInstantiationCallback(callbackFor('other'));
      disposeLastAdd = di.addGlobalInstantiationCallback(repeatedCallback);

      someInjectable = getInjectable({
        id: 'some-id',
        lifecycle: lifecycleEnum.transient,

        instantiate: () => {
          callOrder.push('instantiate');

          return 10;
        },
      });

      di.register(someInjectable);
    });

    it('when disposing the last add, keeps the first add outermost', () => {
      disposeLastAdd();

      di.inject(someInjectable);

      expect(callOrder).toEqual([
        'repeated-before',
        'other-before',
        'instantiate',
        'other-after',
        'repeated-after',
      ]);
    });
  });

  describe('given a callback that does not proceed', () => {
    beforeEach(() => {
      di.addGlobalInstantiationCallback(() => {});
    });

    it('when injecting, throws that the injectable was not instantiated', () => {
      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 10,
      });

      di.register(someInjectable);

      expect(() => di.inject(someInjectable)).toThrow(
        /^A global instantiation callback returned without "some-id" having been instantiated\.$/,
      );
    });
  });

  describe('given a callback that swallows an error thrown by the instantiation', () => {
    beforeEach(() => {
      di.addGlobalInstantiationCallback((id, proceed) => {
        try {
          proceed();
        } catch (error) {
          // swallowed
        }
      });
    });

    describe('when injecting an injectable that throws', () => {
      let someError;
      let error;

      beforeEach(() => {
        someError = new Error('some-error');

        const someInjectable = getInjectable({
          id: 'some-id',

          instantiate: () => {
            throw someError;
          },
        });

        di.register(someInjectable);

        error = errorOf(() => di.inject(someInjectable));
      });

      it('throws that the callback swallowed the error, rather than injecting nothing', () => {
        expect(error?.message).toBe(
          'A global instantiation callback swallowed the error of instantiating "some-id".',
        );
      });

      it('throws with the swallowed error as the cause', () => {
        expect(error?.cause).toBe(someError);
      });
    });

    it('when injecting an injectable that throws undefined, still throws that the callback swallowed the error', () => {
      const someInjectable = getInjectable({
        id: 'some-id',

        instantiate: () => {
          throw undefined;
        },
      });

      di.register(someInjectable);

      expect(errorOf(() => di.inject(someInjectable))?.message).toBe(
        'A global instantiation callback swallowed the error of instantiating "some-id".',
      );
    });
  });

  describe('given a callback that throws after proceeding', () => {
    let someError;
    let instantiateMock;
    let someInjectable;

    beforeEach(() => {
      someError = new Error('some-error');

      di.addGlobalInstantiationCallback((id, proceed) => {
        proceed();

        throw someError;
      });

      instantiateMock = jest.fn(() => 10);

      someInjectable = getInjectable({
        id: 'some-id',
        instantiate: instantiateMock,
      });

      di.register(someInjectable);
    });

    describe('when injecting', () => {
      let error;

      beforeEach(() => {
        error = errorOf(() => di.inject(someInjectable));
      });

      it('throws the error of the callback', () => {
        expect(error).toBe(someError);
      });

      it('when injecting again, instantiates again, as an instance the inject threw for is not remembered', () => {
        instantiateMock.mockClear();

        errorOf(() => di.inject(someInjectable));

        expect(instantiateMock).toHaveBeenCalledTimes(1);
      });
    });

    describe('given an injectable2 of the default lifecycle, and an inject of it that threw', () => {
      let instantiateInstanceMock;
      let someInjectable2;

      beforeEach(() => {
        instantiateInstanceMock = jest.fn(() => 10);

        someInjectable2 = getInjectable2({
          id: 'some-injectable2',
          instantiate: () => instantiateInstanceMock,
        });

        di.register(someInjectable2);

        errorOf(() => di.inject(someInjectable2));
      });

      it('when injecting it again, instantiates again, as an instance the inject threw for is not remembered', () => {
        instantiateInstanceMock.mockClear();

        errorOf(() => di.inject(someInjectable2));

        expect(instantiateInstanceMock).toHaveBeenCalledTimes(1);
      });
    });

    describe('given a keyed injectable, and an inject of it with some key that threw', () => {
      let instantiateKeyedMock;
      let someKeyedInjectable;

      beforeEach(() => {
        instantiateKeyedMock = jest.fn(() => 10);

        someKeyedInjectable = getInjectable({
          id: 'some-keyed-injectable',
          instantiate: instantiateKeyedMock,

          lifecycle: lifecycleEnum.keyedSingleton({
            getInstanceKey: (di, key) => key,
          }),
        });

        di.register(someKeyedInjectable);

        errorOf(() => di.inject(someKeyedInjectable, 'some-key'));
      });

      it('when injecting it with that key again, instantiates again, as an instance the inject threw for is not remembered', () => {
        instantiateKeyedMock.mockClear();

        errorOf(() => di.inject(someKeyedInjectable, 'some-key'));

        expect(instantiateKeyedMock).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('given a callback that keeps proceed and throws, and an injection under it', () => {
    let someError;
    let keptProceed;
    let instantiateMock;
    let error;

    beforeEach(() => {
      someError = new Error('some-error');

      di.addGlobalInstantiationCallback((id, proceed) => {
        keptProceed = proceed;

        throw someError;
      });

      instantiateMock = jest.fn(() => 10);

      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: instantiateMock,
      });

      di.register(someInjectable);

      error = errorOf(() => di.inject(someInjectable));
    });

    it('throws the error of the callback', () => {
      expect(error).toBe(someError);
    });

    describe('when proceeding later', () => {
      let laterError;

      beforeEach(() => {
        laterError = errorOf(keptProceed);
      });

      it('throws that the callback had already returned', () => {
        expect(laterError?.message).toBe(
          'Tried to proceed with the instantiation of "some-id" after its global instantiation callback had returned.',
        );
      });

      it('does not instantiate', () => {
        expect(instantiateMock).not.toHaveBeenCalled();
      });
    });
  });

  describe('given two callbacks, the outer one disposing the inner one before proceeding', () => {
    let innerCallbackSpy;
    let someInjectable;

    beforeEach(() => {
      let disposeInnerCallback;

      di.addGlobalInstantiationCallback((id, proceed) => {
        disposeInnerCallback();

        proceed();
      });

      innerCallbackSpy = jest.fn((id, proceed) => proceed());

      disposeInnerCallback =
        di.addGlobalInstantiationCallback(innerCallbackSpy);

      someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 10,
        lifecycle: lifecycleEnum.transient,
      });

      di.register(someInjectable);
    });

    describe('when injecting', () => {
      let value;

      beforeEach(() => {
        value = di.inject(someInjectable);
      });

      it('injects the instance', () => {
        expect(value).toBe(10);
      });

      it('still calls the inner one, as an instantiation keeps to the callbacks there were when it began', () => {
        expect(innerCallbackSpy).toHaveBeenCalledTimes(1);
      });

      it('when injecting again, does not call the inner one, as it has been disposed', () => {
        innerCallbackSpy.mockClear();

        di.inject(someInjectable);

        expect(innerCallbackSpy).not.toHaveBeenCalled();
      });
    });
  });

  describe('given a callback adding another before it first proceeds', () => {
    let addedCallbackSpy;
    let someInjectable;

    beforeEach(() => {
      addedCallbackSpy = jest.fn((id, proceed) => proceed());

      let added = false;

      di.addGlobalInstantiationCallback((id, proceed) => {
        if (!added) {
          added = true;

          di.addGlobalInstantiationCallback(addedCallbackSpy);
        }

        proceed();
      });

      someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 10,
        lifecycle: lifecycleEnum.transient,
      });

      di.register(someInjectable);
    });

    describe('when injecting', () => {
      let value;

      beforeEach(() => {
        value = di.inject(someInjectable);
      });

      it('injects the instance', () => {
        expect(value).toBe(10);
      });

      it('does not call the added one, as an instantiation keeps to the callbacks there were when it began', () => {
        expect(addedCallbackSpy).not.toHaveBeenCalled();
      });

      it('when injecting again, calls the added one', () => {
        di.inject(someInjectable);

        expect(addedCallbackSpy).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('given the same callback has been added twice', () => {
    let callOrder;

    beforeEach(() => {
      callOrder = [];

      const someCallback = (id, proceed) => {
        callOrder.push('before');

        proceed();

        callOrder.push('after');
      };

      di.addGlobalInstantiationCallback(someCallback);
      di.addGlobalInstantiationCallback(someCallback);
    });

    it('when injecting, wraps the instantiation in it twice', () => {
      const someInjectable = getInjectable({
        id: 'some-id',

        instantiate: () => {
          callOrder.push('instantiate');

          return 10;
        },
      });

      di.register(someInjectable);
      di.inject(someInjectable);

      expect(callOrder).toEqual([
        'before',
        'before',
        'instantiate',
        'after',
        'after',
      ]);
    });
  });

  describe('given a callback that proceeds twice', () => {
    beforeEach(() => {
      di.addGlobalInstantiationCallback((id, proceed) => {
        proceed();
        proceed();
      });
    });

    describe('when injecting', () => {
      let instantiateMock;
      let error;

      beforeEach(() => {
        instantiateMock = jest.fn(() => 10);

        const someInjectable = getInjectable({
          id: 'some-id',
          instantiate: instantiateMock,
        });

        di.register(someInjectable);

        error = errorOf(() => di.inject(someInjectable));
      });

      it('throws that it proceeded more than once', () => {
        expect(error?.message).toBe(
          'Tried to proceed with the instantiation of "some-id" more than once.',
        );
      });

      it('instantiates only once', () => {
        expect(instantiateMock).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('given a callback that proceeds again when the instantiation throws', () => {
    beforeEach(() => {
      di.addGlobalInstantiationCallback((id, proceed) => {
        try {
          proceed();
        } catch (error) {
          proceed();
        }
      });
    });

    describe('when injecting an injectable that throws', () => {
      let instantiateMock;
      let error;

      beforeEach(() => {
        instantiateMock = jest.fn(() => {
          throw new Error('some-error');
        });

        const someInjectable = getInjectable({
          id: 'some-id',
          instantiate: instantiateMock,
        });

        di.register(someInjectable);

        error = errorOf(() => di.inject(someInjectable));
      });

      it('throws that it proceeded more than once', () => {
        expect(error?.message).toBe(
          'Tried to proceed with the instantiation of "some-id" more than once.',
        );
      });

      it('instantiates only once', () => {
        expect(instantiateMock).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('given a callback that proceeds twice, catching the error of the second', () => {
    beforeEach(() => {
      di.addGlobalInstantiationCallback((id, proceed) => {
        proceed();

        try {
          proceed();
        } catch (error) {
          // caught
        }
      });
    });

    describe('when injecting', () => {
      let instantiateMock;
      let error;

      beforeEach(() => {
        instantiateMock = jest.fn(() => 10);

        const someInjectable = getInjectable({
          id: 'some-id',
          instantiate: instantiateMock,
        });

        di.register(someInjectable);

        error = errorOf(() => di.inject(someInjectable));
      });

      it('still throws that it proceeded more than once', () => {
        expect(error?.message).toBe(
          'Tried to proceed with the instantiation of "some-id" more than once.',
        );
      });

      it('instantiates only once', () => {
        expect(instantiateMock).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('given two callbacks, the outer one proceeding twice', () => {
    let innerCallbackSpy;

    beforeEach(() => {
      innerCallbackSpy = jest.fn((id, proceed) => proceed());

      di.addGlobalInstantiationCallback((id, proceed) => {
        proceed();
        proceed();
      });

      di.addGlobalInstantiationCallback(innerCallbackSpy);
    });

    describe('when injecting', () => {
      let error;

      beforeEach(() => {
        const someInjectable = getInjectable({
          id: 'some-id',
          instantiate: () => 10,
        });

        di.register(someInjectable);

        error = errorOf(() => di.inject(someInjectable));
      });

      it('throws that it proceeded more than once', () => {
        expect(error?.message).toBe(
          'Tried to proceed with the instantiation of "some-id" more than once.',
        );
      });

      it('calls the inner callback only once', () => {
        expect(innerCallbackSpy).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('given two callbacks, the outer one keeping proceed without calling it, and an injection that has failed under them', () => {
    let keptProceed;
    let innerCallbackSpy;

    beforeEach(() => {
      innerCallbackSpy = jest.fn((id, proceed) => proceed());

      di.addGlobalInstantiationCallback((id, proceed) => {
        keptProceed = proceed;
      });

      di.addGlobalInstantiationCallback(innerCallbackSpy);

      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 10,
      });

      di.register(someInjectable);

      errorOf(() => di.inject(someInjectable));
    });

    describe('when proceeding later', () => {
      let error;

      beforeEach(() => {
        error = errorOf(keptProceed);
      });

      it('throws that the outer callback had already returned', () => {
        expect(error?.message).toBe(
          'Tried to proceed with the instantiation of "some-id" after its global instantiation callback had returned.',
        );
      });

      it('does not call the inner callback', () => {
        expect(innerCallbackSpy).not.toHaveBeenCalled();
      });
    });
  });

  describe('given two callbacks, the outer one swallowing an error and the inner one throwing before proceeding', () => {
    let someError;

    beforeEach(() => {
      someError = new Error('some-error');

      di.addGlobalInstantiationCallback((id, proceed) => {
        try {
          proceed();
        } catch (error) {
          // swallowed
        }
      });

      di.addGlobalInstantiationCallback(() => {
        throw someError;
      });
    });

    describe('when injecting', () => {
      let error;

      beforeEach(() => {
        const someInjectable = getInjectable({
          id: 'some-id',
          instantiate: () => 10,
        });

        di.register(someInjectable);

        error = errorOf(() => di.inject(someInjectable));
      });

      it('throws that a callback swallowed the error', () => {
        expect(error?.message).toBe(
          'A global instantiation callback swallowed the error of instantiating "some-id".',
        );
      });

      it('throws with the error of the inner callback as the cause', () => {
        expect(error?.cause).toBe(someError);
      });
    });
  });

  describe('given an async callback proceeding before its first await', () => {
    beforeEach(() => {
      di.addGlobalInstantiationCallback(async (id, proceed) => {
        proceed();

        await undefined;
      });
    });

    it('when injecting, injects the instance', () => {
      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 10,
      });

      di.register(someInjectable);

      expect(di.inject(someInjectable)).toBe(10);
    });
  });

  describe('given a callback that proceeds and returns a promise', () => {
    let somePromise;

    beforeEach(() => {
      somePromise = { then: jest.fn() };

      di.addGlobalInstantiationCallback((id, proceed) => {
        proceed();

        return somePromise;
      });
    });

    describe('when injecting', () => {
      let value;

      beforeEach(() => {
        const someInjectable = getInjectable({
          id: 'some-id',
          instantiate: () => 10,
        });

        di.register(someInjectable);

        value = di.inject(someInjectable);
      });

      it('injects the instance', () => {
        expect(value).toBe(10);
      });

      it('leaves the promise to the callback', () => {
        expect(somePromise.then).not.toHaveBeenCalled();
      });
    });
  });

  describe('given an async callback throwing after it proceeds, before its first await', () => {
    let someError;
    let callbackRejection;
    let instantiateMock;
    let someInjectable;

    beforeEach(() => {
      someError = new Error('some-error');

      di.addGlobalInstantiationCallback((id, proceed) => {
        const callbackPromise = (async () => {
          proceed();

          throw someError;
        })();

        callbackRejection = callbackPromise.then(
          () => undefined,
          error => error,
        );

        return callbackPromise;
      });

      instantiateMock = jest.fn(() => 10);

      someInjectable = getInjectable({
        id: 'some-id',
        instantiate: instantiateMock,
      });

      di.register(someInjectable);
    });

    describe('when injecting', () => {
      let value;

      beforeEach(() => {
        value = di.inject(someInjectable);
      });

      it('injects the instance, as what an async callback throws after proceeding never reaches the inject', () => {
        expect(value).toBe(10);
      });

      it('leaves the error to the promise of the callback, for it to handle', async () => {
        expect(await callbackRejection).toBe(someError);
      });

      it('when injecting again, does not instantiate again, as the instance is remembered', () => {
        instantiateMock.mockClear();

        di.inject(someInjectable);

        expect(instantiateMock).not.toHaveBeenCalled();
      });
    });
  });

  describe('given an async callback awaiting before it proceeds', () => {
    let callbackPromise;

    beforeEach(() => {
      di.addGlobalInstantiationCallback((id, proceed) => {
        callbackPromise = (async () => {
          await undefined;

          proceed();
        })();

        return callbackPromise;
      });
    });

    describe('when injecting', () => {
      let instantiateMock;
      let error;

      beforeEach(() => {
        instantiateMock = jest.fn(() => 10);

        const someInjectable = getInjectable({
          id: 'some-id',
          instantiate: instantiateMock,
        });

        di.register(someInjectable);

        error = errorOf(() => di.inject(someInjectable));
      });

      it('throws that the callback must proceed before its first await', () => {
        expect(error?.message).toBe(
          'A global instantiation callback returned a promise without "some-id" having been instantiated: it either threw or awaited before proceeding, and an inject is synchronous, so a callback must proceed before its first await.',
        );
      });

      describe('when the callback proceeds after its await', () => {
        let laterError;

        beforeEach(async () => {
          laterError = await callbackPromise.then(
            () => undefined,
            error => error,
          );
        });

        it('throws that the callback had already returned', () => {
          expect(laterError?.message).toBe(
            'Tried to proceed with the instantiation of "some-id" after its global instantiation callback had returned.',
          );
        });

        it('does not instantiate', () => {
          expect(instantiateMock).not.toHaveBeenCalled();
        });
      });
    });
  });

  describe('given an async callback throwing before it proceeds', () => {
    let callbackPromise;

    beforeEach(() => {
      di.addGlobalInstantiationCallback(() => {
        callbackPromise = (async () => {
          throw new Error('some-error');
        })();

        return callbackPromise;
      });
    });

    describe('when injecting', () => {
      let error;

      beforeEach(() => {
        const someInjectable = getInjectable({
          id: 'some-id',
          instantiate: () => 10,
        });

        di.register(someInjectable);

        error = errorOf(() => di.inject(someInjectable));
      });

      it('throws that the callback either threw or awaited before proceeding, as the inject cannot wait for its promise to tell which', () => {
        expect(error?.message).toBe(
          'A global instantiation callback returned a promise without "some-id" having been instantiated: it either threw or awaited before proceeding, and an inject is synchronous, so a callback must proceed before its first await.',
        );
      });

      it('leaves the error of the callback to its promise', async () => {
        await expect(callbackPromise).rejects.toThrow(/^some-error$/);
      });
    });
  });

  describe('given a callback returning a promise without proceeding, and an injection under it', () => {
    let somePromise;

    beforeEach(() => {
      somePromise = { then: jest.fn() };

      di.addGlobalInstantiationCallback(() => somePromise);

      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 10,
      });

      di.register(someInjectable);

      errorOf(() => di.inject(someInjectable));
    });

    it('handles the rejection of the promise, as the inject throws for it', () => {
      expect(somePromise.then).toHaveBeenCalledWith(
        undefined,
        expect.any(Function),
      );
    });

    it('takes the rejection quietly, as the inject has thrown for it', () => {
      const [, handleRejection] = somePromise.then.mock.calls[0];

      expect(() => handleRejection(new Error('irrelevant'))).not.toThrow();
    });
  });

  describe('given an async callback wrapping thrown errors with context', () => {
    beforeEach(() => {
      di.addGlobalInstantiationCallback(async (id, proceed) => {
        try {
          proceed();
        } catch (error) {
          throw new Error(
            `Error while instantiating "${id}": ${error.message}`,
          );
        }
      });
    });

    it('when injecting an injectable that throws, throws its error as it is, as an async callback cannot wrap it', () => {
      const someError = new Error('some-error');

      const someInjectable = getInjectable({
        id: 'some-id',

        instantiate: () => {
          throw someError;
        },
      });

      di.register(someInjectable);

      expect(errorOf(() => di.inject(someInjectable))).toBe(someError);
    });
  });

  describe('given a callback returning a promise having caught the error of the instantiation, and an injection under it', () => {
    let somePromise;
    let someError;
    let error;

    beforeEach(() => {
      somePromise = { then: jest.fn() };

      someError = new Error('some-error');

      di.addGlobalInstantiationCallback((id, proceed) => {
        try {
          proceed();
        } catch (error) {
          return somePromise;
        }

        return undefined;
      });

      const someInjectable = getInjectable({
        id: 'some-id',

        instantiate: () => {
          throw someError;
        },
      });

      di.register(someInjectable);

      error = errorOf(() => di.inject(someInjectable));
    });

    it('throws the error of the instantiation as it is, as a callback returning a promise is async', () => {
      expect(error).toBe(someError);
    });

    it('handles the rejection of the promise, as the inject throws for it', () => {
      expect(somePromise.then).toHaveBeenCalledWith(
        undefined,
        expect.any(Function),
      );
    });

    it('takes the rejection quietly, as the inject has thrown for it', () => {
      const [, handleRejection] = somePromise.then.mock.calls[0];

      expect(() => handleRejection(new Error('irrelevant'))).not.toThrow();
    });
  });

  describe('given an async callback proceeding twice', () => {
    let instantiateMock;
    let error;

    beforeEach(() => {
      di.addGlobalInstantiationCallback(async (id, proceed) => {
        proceed();
        proceed();
      });

      instantiateMock = jest.fn(() => 10);

      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: instantiateMock,
      });

      di.register(someInjectable);

      error = errorOf(() => di.inject(someInjectable));
    });

    it('when injecting, throws that it proceeded more than once, though its promise is all the second proceed threw to', () => {
      expect(error?.message).toBe(
        'Tried to proceed with the instantiation of "some-id" more than once.',
      );
    });

    it('when injecting, instantiates only once', () => {
      expect(instantiateMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('given a callback proceeding twice, catching the error of the second, and returning a promise, and an injection under it', () => {
    let somePromise;
    let error;

    beforeEach(() => {
      somePromise = { then: jest.fn() };

      di.addGlobalInstantiationCallback((id, proceed) => {
        proceed();

        try {
          proceed();
        } catch (error) {
          // caught
        }

        return somePromise;
      });

      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 10,
      });

      di.register(someInjectable);

      error = errorOf(() => di.inject(someInjectable));
    });

    it('throws that it proceeded more than once', () => {
      expect(error?.message).toBe(
        'Tried to proceed with the instantiation of "some-id" more than once.',
      );
    });

    it('handles the rejection of the promise, as the inject throws for it', () => {
      expect(somePromise.then).toHaveBeenCalledWith(
        undefined,
        expect.any(Function),
      );
    });
  });

  describe('given a callback proceeding and returning null', () => {
    beforeEach(() => {
      di.addGlobalInstantiationCallback((id, proceed) => {
        proceed();

        return null;
      });
    });

    it('when injecting, injects the instance, as null is no promise', () => {
      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 10,
      });

      di.register(someInjectable);

      expect(di.inject(someInjectable)).toBe(10);
    });
  });

  describe('given a callback wrapping thrown errors with context, and an async callback within it', () => {
    beforeEach(() => {
      di.addGlobalInstantiationCallback((id, proceed) => {
        try {
          proceed();
        } catch (error) {
          throw new Error(`outer: ${error.message}`);
        }
      });

      di.addGlobalInstantiationCallback(async (id, proceed) => {
        proceed();
      });
    });

    it('when injecting an injectable that throws, throws with the context of the outer one, as only the async one cannot wrap it', () => {
      const someInjectable = getInjectable({
        id: 'some-id',

        instantiate: () => {
          throw new Error('some-error');
        },
      });

      di.register(someInjectable);

      expect(() => di.inject(someInjectable)).toThrow(/^outer: some-error$/);
    });
  });

  describe('given an async callback, and a callback wrapping thrown errors with context within it', () => {
    beforeEach(() => {
      di.addGlobalInstantiationCallback(async (id, proceed) => {
        proceed();
      });

      di.addGlobalInstantiationCallback((id, proceed) => {
        try {
          proceed();
        } catch (error) {
          throw new Error(`inner: ${error.message}`);
        }
      });
    });

    it('when injecting an injectable that throws, throws the error as it reached the async one, with the context of the inner one', () => {
      const someInjectable = getInjectable({
        id: 'some-id',

        instantiate: () => {
          throw new Error('some-error');
        },
      });

      di.register(someInjectable);

      expect(() => di.inject(someInjectable)).toThrow(/^inner: some-error$/);
    });
  });

  describe('given two callbacks that proceed and return a promise', () => {
    let someOuterPromise;
    let someInnerPromise;

    beforeEach(() => {
      someOuterPromise = { then: jest.fn() };
      someInnerPromise = { then: jest.fn() };

      di.addGlobalInstantiationCallback((id, proceed) => {
        proceed();

        return someOuterPromise;
      });

      di.addGlobalInstantiationCallback((id, proceed) => {
        proceed();

        return someInnerPromise;
      });
    });

    describe('when injecting', () => {
      let value;

      beforeEach(() => {
        const someInjectable = getInjectable({
          id: 'some-id',
          instantiate: () => 10,
        });

        di.register(someInjectable);

        value = di.inject(someInjectable);
      });

      it('injects the instance', () => {
        expect(value).toBe(10);
      });

      it('leaves the promise of the outer one to it', () => {
        expect(someOuterPromise.then).not.toHaveBeenCalled();
      });

      it('leaves the promise of the inner one to it', () => {
        expect(someInnerPromise.then).not.toHaveBeenCalled();
      });
    });
  });

  describe('given a callback trying to get hold of the instance', () => {
    let proceedResults;

    beforeEach(() => {
      proceedResults = [];

      di.addGlobalInstantiationCallback((id, proceed) => {
        proceedResults.push(proceed());

        return 'some-replacement';
      });
    });

    describe('when injecting an injectable1', () => {
      let value;

      beforeEach(() => {
        const someInjectable = getInjectable({
          id: 'some-id',
          instantiate: () => 'some-secret',
        });

        di.register(someInjectable);

        value = di.inject(someInjectable);
      });

      it('proceeding yields nothing', () => {
        expect(proceedResults).toStrictEqual([undefined]);
      });

      it('injects the instance, not what the callback returns', () => {
        expect(value).toBe('some-secret');
      });
    });

    describe('when injecting an injectable2', () => {
      let value;

      beforeEach(() => {
        const someInjectable = getInjectable2({
          id: 'some-id',
          instantiate: () => () => 'some-secret',
        });

        di.register(someInjectable);

        value = di.inject(someInjectable);
      });

      it('proceeding yields nothing', () => {
        expect(proceedResults).toStrictEqual([undefined]);
      });

      it('injects the instance, not what the callback returns', () => {
        expect(value).toBe('some-secret');
      });
    });
  });

  describe('given two callbacks, the inner one returning something', () => {
    let proceedResults;
    let someInjectable;

    beforeEach(() => {
      proceedResults = [];

      di.addGlobalInstantiationCallback((id, proceed) => {
        proceedResults.push(proceed());
      });

      di.addGlobalInstantiationCallback((id, proceed) => {
        proceed();

        return 'some-message-for-the-outer-callback';
      });

      someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 'some-secret',
      });

      di.register(someInjectable);
    });

    it('when injecting, proceeding yields nothing to the outer one', () => {
      di.inject(someInjectable);

      expect(proceedResults).toStrictEqual([undefined]);
    });
  });

  describe('given two callbacks wrapping thrown errors with context', () => {
    beforeEach(() => {
      const wrappingCallbackFor = name => (id, proceed) => {
        try {
          proceed();
        } catch (error) {
          throw new Error(`${name}: ${error.message}`);
        }
      };

      di.addGlobalInstantiationCallback(wrappingCallbackFor('outer'));
      di.addGlobalInstantiationCallback(wrappingCallbackFor('inner'));
    });

    it('when injecting an injectable that throws, throws with the context of both', () => {
      const someInjectable = getInjectable({
        id: 'some-id',

        instantiate: () => {
          throw new Error('some-error');
        },
      });

      di.register(someInjectable);

      expect(() => di.inject(someInjectable)).toThrow(
        /^outer: inner: some-error$/,
      );
    });
  });

  describe('given a callback that proceeds and keeps proceed for later, and an injection under it', () => {
    let keptProceed;
    let instantiateMock;

    beforeEach(() => {
      di.addGlobalInstantiationCallback((id, proceed) => {
        keptProceed = proceed;

        proceed();
      });

      instantiateMock = jest.fn(() => 10);

      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: instantiateMock,
      });

      di.register(someInjectable);
      di.inject(someInjectable);
    });

    describe('when proceeding again after the injection', () => {
      let error;

      beforeEach(() => {
        instantiateMock.mockClear();

        error = errorOf(keptProceed);
      });

      it('throws that it proceeded more than once', () => {
        expect(error?.message).toBe(
          'Tried to proceed with the instantiation of "some-id" more than once.',
        );
      });

      it('does not instantiate again', () => {
        expect(instantiateMock).not.toHaveBeenCalled();
      });
    });
  });

  describe('given a callback that keeps proceed without calling it, and an injection that has failed under it', () => {
    let keptProceed;
    let instantiateMock;

    beforeEach(() => {
      di.addGlobalInstantiationCallback((id, proceed) => {
        keptProceed = proceed;
      });

      instantiateMock = jest.fn(() => 10);

      const someInjectable = getInjectable({
        id: 'some-id',
        instantiate: instantiateMock,
      });

      di.register(someInjectable);

      errorOf(() => di.inject(someInjectable));
    });

    describe('when proceeding later', () => {
      let error;

      beforeEach(() => {
        error = errorOf(keptProceed);
      });

      it('throws that the callback had already returned', () => {
        expect(error?.message).toBe(
          'Tried to proceed with the instantiation of "some-id" after its global instantiation callback had returned.',
        );
      });

      it('does not instantiate', () => {
        expect(instantiateMock).not.toHaveBeenCalled();
      });
    });
  });

  describe('given a callback and its disposer', () => {
    let callbackSpy;
    let dispose;
    let someInjectable;

    beforeEach(() => {
      callbackSpy = jest.fn().mockImplementation((id, proceed) => proceed());

      dispose = di.addGlobalInstantiationCallback(callbackSpy);

      someInjectable = getInjectable({
        id: 'some-id',
        lifecycle: lifecycleEnum.transient,
        instantiate: () => 10,
      });

      di.register(someInjectable);
    });

    describe('when disposed, and injecting', () => {
      let value;

      beforeEach(() => {
        dispose();

        value = di.inject(someInjectable);
      });

      it('does not call the callback', () => {
        expect(callbackSpy).not.toHaveBeenCalled();
      });

      it('injects the instance', () => {
        expect(value).toBe(10);
      });
    });

    describe('given the same callback has been added again', () => {
      beforeEach(() => {
        di.addGlobalInstantiationCallback(callbackSpy);
      });

      describe('when disposing the first add', () => {
        beforeEach(() => {
          dispose();
        });

        it('when injecting, still calls it for the other add', () => {
          di.inject(someInjectable);

          expect(callbackSpy).toHaveBeenCalledTimes(1);
        });

        it('when disposing the first add again, and injecting, still calls it for the other add', () => {
          dispose();

          di.inject(someInjectable);

          expect(callbackSpy).toHaveBeenCalledTimes(1);
        });
      });
    });
  });

  describe('given an instantiation decorator', () => {
    let callbackSpy;
    let someInjectable;

    beforeEach(() => {
      callbackSpy = jest.fn().mockImplementation((id, proceed) => proceed());

      someInjectable = getInjectable({
        id: 'some-id',
        instantiate: () => 10,
      });

      const someDecorator = getInjectable2({
        id: 'some-decorator',
        injectionToken: instantiationDecoratorToken.for(someInjectable),

        instantiate:
          () =>
          () =>
          instantiate =>
          (di, ...params) =>
            instantiate(di, ...params) + 1,
      });

      di.register(someDecorator, someInjectable);
      di.addGlobalInstantiationCallback(callbackSpy);
    });

    describe('when injecting', () => {
      let value;

      beforeEach(() => {
        value = di.inject(someInjectable);
      });

      it('injects the decorated instance', () => {
        expect(value).toBe(11);
      });

      it('calls the callback for the decorator too, within the one of the decorated injectable', () => {
        expect(callbackSpy.mock.calls.map(call => call[0])).toEqual([
          'some-id',
          'some-decorator',
        ]);
      });
    });
  });
});

// What calling something throws, which it must: nothing thrown fails the test,
// so that throwing undefined is told from not throwing.
const errorOf = toBeAttempted => {
  try {
    toBeAttempted();
  } catch (error) {
    return error;
  }

  throw new Error('Expected a throw, but nothing was thrown.');
};
