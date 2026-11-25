import createContainer from '../dependency-injection-container/createContainer';
import getInjectable from '../getInjectable/getInjectable';
import getInjectable2 from '../getInjectable2/getInjectable2';
import lifecycleEnum from '../dependency-injection-container/lifecycleEnum';
import { instancePurgeCallbackToken } from '../dependency-injection-container/tokens';

// An instance can be anything, a falsy value included, and it is remembered
// like any other: instantiated once, and the same from then on. The one
// exception is `undefined`, at the end.
describe('falsy-instances', () => {
  [
    ['false', false],
    ['zero', 0],
    ['an empty string', ''],
    ['null', null],
    ['NaN', NaN],
  ].forEach(([name, falsyInstance]) => {
    describe(`given an instance that is ${name}`, () => {
      let di;
      let instantiateMock;

      beforeEach(() => {
        di = createContainer('some-container');
        instantiateMock = jest.fn(() => falsyInstance);
      });

      it('given a singleton, when injected many times, instantiates once', () => {
        const someInjectable = getInjectable({
          id: 'some-injectable',
          instantiate: instantiateMock,
          lifecycle: lifecycleEnum.singleton,
        });

        di.register(someInjectable);

        const actual = [di.inject(someInjectable), di.inject(someInjectable)];

        expect(actual).toEqual([falsyInstance, falsyInstance]);
        expect(instantiateMock).toHaveBeenCalledTimes(1);
      });

      it('given a singleton, when injected many times with meta, instantiates once', () => {
        const someInjectable = getInjectable({
          id: 'some-injectable',
          instantiate: instantiateMock,
          lifecycle: lifecycleEnum.singleton,
        });

        di.register(someInjectable);

        di.injectWithMeta(someInjectable);

        const actual = di.injectWithMeta(someInjectable);

        expect(actual).toEqual({
          instance: falsyInstance,
          meta: { id: 'some-injectable' },
        });

        expect(instantiateMock).toHaveBeenCalledTimes(1);
      });

      it('given a keyed singleton, when injected many times with the same key, instantiates once', () => {
        const someInjectable = getInjectable({
          id: 'some-injectable',
          instantiate: instantiateMock,

          lifecycle: lifecycleEnum.keyedSingleton({
            getInstanceKey: (di, key) => key,
          }),
        });

        di.register(someInjectable);

        const actual = [
          di.inject(someInjectable, 'some-key'),
          di.inject(someInjectable, 'some-key'),
        ];

        expect(actual).toEqual([falsyInstance, falsyInstance]);
        expect(instantiateMock).toHaveBeenCalledTimes(1);
      });

      it('given an injectable2 without parameters, when injected many times, instantiates once', () => {
        const someInjectable = getInjectable2({
          id: 'some-injectable',
          instantiate: () => instantiateMock,
        });

        di.register(someInjectable);

        const actual = [di.inject(someInjectable), di.inject(someInjectable)];

        expect(actual).toEqual([falsyInstance, falsyInstance]);
        expect(instantiateMock).toHaveBeenCalledTimes(1);
      });

      it('given an injectable2 with a parameter, when injected many times with the same parameter, instantiates once', () => {
        const someInjectable = getInjectable2({
          id: 'some-injectable',
          instantiate: () => instantiateMock,
        });

        di.register(someInjectable);

        const actual = [
          di.inject(someInjectable, 'some-parameter'),
          di.inject(someInjectable, 'some-parameter'),
        ];

        expect(actual).toEqual([falsyInstance, falsyInstance]);
        expect(instantiateMock).toHaveBeenCalledTimes(1);
      });

      it('given an injectable2 injected without a parameter, and then with one, when injected without a parameter again, does not instantiate again', () => {
        const someInjectable = getInjectable2({
          id: 'some-injectable',
          instantiate: () => instantiateMock,
        });

        di.register(someInjectable);

        di.inject(someInjectable);
        di.inject(someInjectable, 'some-parameter');

        instantiateMock.mockClear();

        const actual = di.inject(someInjectable);

        expect(actual).toEqual(falsyInstance);
        expect(instantiateMock).not.toHaveBeenCalled();
      });

      it('given a singleton injected by another injectable many times, instantiates once', () => {
        const someInjectable = getInjectable2({
          id: 'some-injectable',
          instantiate: () => instantiateMock,
        });

        const someConsumer = getInjectable2({
          id: 'some-consumer',
          transient: true,
          instantiate: di => () => di.inject(someInjectable)(),
        });

        di.register(someInjectable, someConsumer);

        const actual = [di.inject(someConsumer), di.inject(someConsumer)];

        expect(actual).toEqual([falsyInstance, falsyInstance]);
        expect(instantiateMock).toHaveBeenCalledTimes(1);
      });

      it('given a callback for the purge of instances, when the instance is purged, the callback is given the instance as it was made', () => {
        const someInjectable = getInjectable2({
          id: 'some-injectable',
          instantiate: () => instantiateMock,
        });

        const purged = [];

        const somePurgeCallback = getInjectable2({
          id: 'some-purge-callback',
          injectionToken: instancePurgeCallbackToken.for(someInjectable),

          instantiate:
            () =>
            () =>
            ({ instance }) =>
            () => {
              purged.push(instance);
            },
        });

        di.register(someInjectable, somePurgeCallback);

        di.inject(someInjectable);
        di.purge(someInjectable);

        expect(purged).toEqual([falsyInstance]);
      });

      it('given injected with and without a parameter, the number of instances counts both', () => {
        const someInjectable = getInjectable2({
          id: 'some-injectable',
          instantiate: () => instantiateMock,
        });

        di.register(someInjectable);

        di.inject(someInjectable);
        di.inject(someInjectable, 'some-parameter');

        expect(di.getNumberOfInstances()).toEqual({ 'some-injectable': 2 });
      });

      it('given a singleton that was injected, when purged and injected again, instantiates again', () => {
        const someInjectable = getInjectable2({
          id: 'some-injectable',
          instantiate: () => instantiateMock,
        });

        di.register(someInjectable);

        di.inject(someInjectable);
        di.purge(someInjectable);
        di.inject(someInjectable);

        expect(instantiateMock).toHaveBeenCalledTimes(2);
      });
    });
  });

  // A factory that returns nothing has made no instance to remember, so it is
  // called again each time. Code written as an action relies on this: an
  // injectable2 whose factory does the work itself, and returns nothing.
  describe('given an instance that is undefined', () => {
    let di;
    let instantiateMock;

    beforeEach(() => {
      di = createContainer('some-container');
      instantiateMock = jest.fn(() => undefined);
    });

    it('given a singleton, when injected many times, instantiates each time', () => {
      const someInjectable = getInjectable({
        id: 'some-injectable',
        instantiate: instantiateMock,
        lifecycle: lifecycleEnum.singleton,
      });

      di.register(someInjectable);

      di.inject(someInjectable);
      di.inject(someInjectable);

      expect(instantiateMock).toHaveBeenCalledTimes(2);
    });

    it('given an injectable2 without parameters, when injected many times, calls the factory each time', () => {
      const someInjectable = getInjectable2({
        id: 'some-injectable',
        instantiate: () => instantiateMock,
      });

      di.register(someInjectable);

      di.inject(someInjectable);
      di.inject(someInjectable);

      expect(instantiateMock).toHaveBeenCalledTimes(2);
    });

    it('given an injectable2 with a parameter, when injected many times with the same parameter, calls the factory each time', () => {
      const someInjectable = getInjectable2({
        id: 'some-injectable',
        instantiate: () => instantiateMock,
      });

      di.register(someInjectable);

      di.inject(someInjectable, 'some-parameter');
      di.inject(someInjectable, 'some-parameter');

      expect(instantiateMock).toHaveBeenCalledTimes(2);
    });
  });
});
