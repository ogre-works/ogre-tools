import createContainer from '../dependency-injection-container/createContainer';
import getInjectable2 from '../getInjectable2/getInjectable2';
import lifecycleEnum from '../dependency-injection-container/lifecycleEnum';
import { getDiMixin } from '../getDiMixin/getDiMixin';

// What the `di` of an injectable2 keeps for the getters it shares with every
// other `di` can be reached by whoever holds it, through the keys it keeps it
// under. None of it may change what the container does for anyone else, nor
// reach the `di` of another party, which would let it act as that party.
describe('reach of the di of an injectable2', () => {
  let di;
  let someMixin;

  beforeEach(() => {
    di = createContainer('some-container');

    someMixin = getDiMixin({
      id: 'some-mixin',
      members: { someMember: () => 'some-value' },
    });

    di.registerMixin(someMixin);
  });

  describe('given a keyed injectable2 has been injected, and an injectable2 searching all its di keeps', () => {
    let someKeyedInjectable;
    let reachable;

    beforeEach(() => {
      someKeyedInjectable = getInjectable2({
        id: 'some-keyed-injectable',

        lifecycle: lifecycleEnum.keyedSingleton({
          getInstanceKey: (di, key) => key,
        }),

        instantiate: () => key => `instance-for-${key}`,
      });

      const someSearchingInjectable = getInjectable2({
        id: 'some-searching-injectable',
        instantiate: di => () => everythingKeptBy(di),
      });

      di.register(someKeyedInjectable, someSearchingInjectable);
      di.inject(someKeyedInjectable, 'some-key');

      reachable = di.inject(someSearchingInjectable);
    });

    it('finds nothing keeping the di of the keyed injectable, as that would let it act as that injectable', () => {
      const found = reachable
        .filter(value => value instanceof WeakMap || value instanceof Map)
        .map(map => map.get(someKeyedInjectable))
        .filter(value => value !== undefined);

      expect(found).toEqual([]);
    });
  });

  describe('given an injectable2 trying to change everything its di keeps', () => {
    let someOtherInjectable;

    beforeEach(() => {
      const someTamperingInjectable = getInjectable2({
        id: 'some-tampering-injectable',

        instantiate: di => () => {
          for (const value of everythingKeptBy(di)) {
            if (value instanceof Map) {
              value.clear();
            }

            for (const key of Reflect.ownKeys(value)) {
              try {
                value[key] = undefined;
              } catch (error) {
                // refused
              }
            }
          }
        },
      });

      someOtherInjectable = getInjectable2({
        id: 'some-other-injectable',
        instantiate: di => () => di.someMember,
      });

      di.register(someTamperingInjectable, someOtherInjectable);
      di.inject(someTamperingInjectable);
    });

    it('when another injectable2 uses a member of a mixin, it still has it', () => {
      expect(di.inject(someOtherInjectable)).toBe('some-value');
    });
  });

  describe('given an injectable2 has put a getter on what every di shares, under the name of a member of a mixin yet to be registered', () => {
    let someLaterMixin;

    beforeEach(() => {
      const somePlantingInjectable = getInjectable2({
        id: 'some-planting-injectable',

        instantiate: di => () => {
          Object.defineProperty(Object.getPrototypeOf(di), 'someLaterMember', {
            configurable: true,
            get: () => 'some-planted-value',
          });
        },
      });

      someLaterMixin = getDiMixin({
        id: 'some-later-mixin',
        members: { someLaterMember: () => 'some-value' },
      });

      di.register(somePlantingInjectable);
      di.inject(somePlantingInjectable);
    });

    it('when registering the mixin, throws, as the getter would be handed the di of each injectable2 reading the member', () => {
      expect(() => di.registerMixin(someLaterMixin)).toThrow(
        /^Tried to register mixin "some-later-mixin" in container "some-container", but something other than a container has put its member "someLaterMember" on the di of every injectable2\.$/,
      );
    });
  });
});

// What a `di` keeps under the keys of symbols, and everything reachable from
// it, but for the injectable's own definition, which is as much the
// injectable's as its module is.
const everythingKeptBy = di =>
  Object.getOwnPropertySymbols(di)
    .map(key => di[key])
    .filter(value => !value?.aliasType)
    .flatMap(value => [value, ...everythingReachableFrom(value)]);

// Everything reachable from a value through its own keys, those of symbols
// included, and the values of maps, a few steps deep.
const everythingReachableFrom = (root, depth = 2) => {
  const seen = new Set();

  const visit = (value, stepsLeft) => {
    if (
      value === null ||
      (typeof value !== 'object' && typeof value !== 'function') ||
      seen.has(value) ||
      stepsLeft < 0
    ) {
      return;
    }

    seen.add(value);

    for (const key of Reflect.ownKeys(value)) {
      let child;

      try {
        child = value[key];
      } catch (error) {
        continue;
      }

      visit(child, stepsLeft - 1);
    }

    if (value instanceof Map) {
      for (const child of value.values()) {
        visit(child, stepsLeft - 1);
      }
    }
  };

  visit(root, depth);

  seen.delete(root);

  return [...seen];
};
