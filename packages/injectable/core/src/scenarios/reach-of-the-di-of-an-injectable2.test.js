import createContainer from '../dependency-injection-container/createContainer';
import getInjectable from '../getInjectable/getInjectable';
import getInjectable2 from '../getInjectable2/getInjectable2';
import lifecycleEnum from '../dependency-injection-container/lifecycleEnum';
import { getDiMixin } from '../getDiMixin/getDiMixin';

// Whoever holds the `di` of an injectable2 can reach what it keeps, under keys
// of strings or of symbols, and the prototype it shares with every other `di`.
// None of that may change what the container does for anyone else, nor reach
// the `di` of another party, which would let it act as that party.
//
// That is as far as it goes: what shares the realm with the container can
// still patch the built-ins it uses, change the definition of an injectable
// it imports, or register a decorator for one.
describe('reach of the di of an injectable2', () => {
  let di;

  beforeEach(() => {
    di = createContainer('some-container');

    const someMixin = getDiMixin({
      id: 'some-mixin',
      members: { someMember: () => 'some-value' },
    });

    di.registerMixin(someMixin);
  });

  describe('given a global instantiation callback, a keyed injectable2 that has been injected, and an injectable2 searching everything its di keeps', () => {
    let someCallback;
    let disOfKeyedInjectable;
    let reachable;

    beforeEach(() => {
      someCallback = (id, proceed) => proceed();

      di.addGlobalInstantiationCallback(someCallback);

      disOfKeyedInjectable = [];

      const someKeyedInjectable = getInjectable2({
        id: 'some-keyed-injectable',

        lifecycle: lifecycleEnum.keyedSingleton({
          getInstanceKey: (di, key) => {
            disOfKeyedInjectable.push(di);

            return key;
          },
        }),

        instantiate: di => {
          disOfKeyedInjectable.push(di);

          return key => `instance-for-${key}`;
        },
      });

      const someSearchingInjectable = getInjectable2({
        id: 'some-searching-injectable',
        instantiate: di => () => everythingKeptBy(di),
      });

      di.register(someKeyedInjectable, someSearchingInjectable);
      di.inject(someKeyedInjectable, 'some-key');

      reachable = di.inject(someSearchingInjectable);
    });

    it('the keyed injectable has been given the dis to be looked for', () => {
      expect(disOfKeyedInjectable).toHaveLength(2);
    });

    it('finds none of the dis of the keyed injectable, as that would let it act as that injectable', () => {
      const found = reachable.filter(value =>
        disOfKeyedInjectable.includes(value),
      );

      expect(found).toEqual([]);
    });

    it('finds no map or set, as what is in one is handed to whoever holds it', () => {
      const found = reachable.filter(
        value =>
          value instanceof Map ||
          value instanceof WeakMap ||
          value instanceof Set ||
          value instanceof WeakSet,
      );

      expect(found).toEqual([]);
    });

    it('finds no object but frozen ones, as one could otherwise be changed for everyone', () => {
      const found = reachable.filter(
        value =>
          typeof value === 'object' &&
          value !== null &&
          !Object.isFrozen(value),
      );

      expect(found).toEqual([]);
    });

    it('finds no global instantiation callback, as only the container has the callbacks', () => {
      expect(reachable).not.toContain(someCallback);
    });
  });

  describe('given an injectable2 trying to change everything its di keeps', () => {
    let someOtherInjectable;
    let someScopedInjectable;

    beforeEach(() => {
      const someTamperingInjectable = getInjectable2({
        id: 'some-tampering-injectable',

        instantiate: di => () => {
          for (const value of everythingKeptBy(di)) {
            if (value instanceof Map || value instanceof Set) {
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

      someScopedInjectable = getInjectable2({
        id: 'some-scoped-injectable',
        instantiate: di => () => di.scopedId,
      });

      const registerInScopeInjectable = getInjectable({
        id: 'some-scope',

        instantiate: di => injectable => {
          di.register(injectable);
        },

        scope: true,
      });

      di.register(
        someTamperingInjectable,
        someOtherInjectable,
        registerInScopeInjectable,
      );

      di.inject(registerInScopeInjectable)(someScopedInjectable);

      di.inject(someTamperingInjectable);
    });

    it('when another injectable2 uses a member of a mixin, it still has it', () => {
      expect(di.inject(someOtherInjectable)).toBe('some-value');
    });

    it('when an injectable2 in a scope tells its scoped id, it is still the one of the scope', () => {
      expect(di.inject(someScopedInjectable)).toEqual([
        'some-scope',
        'some-scoped-injectable',
      ]);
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

// Everything a `di` keeps, under keys of strings or of symbols, and what is on
// the prototype it shares with every other `di`, and everything reachable from
// those, but for the injectable's own definition, which is as much the
// injectable's as its module is.
//
// The prototype itself is left out: it takes the members of mixins as they are
// registered, so it cannot be frozen, and what may be put on it is told by the
// scenario of a getter put there.
const everythingKeptBy = di => {
  const prototype = Object.getPrototypeOf(di);

  const ownMembers = Reflect.ownKeys(di)
    .map(key => di[key])
    .filter(value => !value?.aliasType);

  const membersOnPrototype = Reflect.ownKeys(prototype).flatMap(key => {
    const { get, value } = Object.getOwnPropertyDescriptor(prototype, key);

    return [get, value];
  });

  return [...ownMembers, ...membersOnPrototype]
    .filter(isObjectOrFunction)
    .flatMap(value => [value, ...everythingReachableFrom(value, ownMembers)]);
};

// Everything reachable from a value, a few steps deep, through its own keys,
// those of symbols included, the values of maps, and what calling a function
// with nothing gives. The members of the `di` are not called, as they do what
// they are for.
const everythingReachableFrom = (root, notToBeCalled, depth = 3) => {
  const seen = new Set();

  const visit = (value, stepsLeft) => {
    if (!isObjectOrFunction(value) || seen.has(value) || stepsLeft < 0) {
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

    if (typeof value === 'function' && !notToBeCalled.includes(value)) {
      let child;

      try {
        child = value();
      } catch (error) {
        return;
      }

      visit(child, stepsLeft - 1);
    }
  };

  visit(root, depth);

  seen.delete(root);

  return [...seen];
};

const isObjectOrFunction = value =>
  (typeof value === 'object' && value !== null) || typeof value === 'function';
