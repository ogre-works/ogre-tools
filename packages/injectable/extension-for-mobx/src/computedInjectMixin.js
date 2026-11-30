import { action, computed, createAtom, observable } from 'mobx';
import { getDiMixin } from '@ogre-tools/injectable';
import { atomsByTokenInjectable } from './computedInjectMany';

// Reactive injects as members of the `di`: a mixin, registered by
// `registerMobX`, that gives each `di` its own `computedInjectMany` and the
// like. A member injects through the `di` it is read from, so it injects as
// that party: what is there for that party is what it gets, a token bound to
// scope included, and what the party did not declare as a consumption is
// refused, as for any inject of its own.
//
// The helpers that are injected instead (`computedInjectMany2InjectionToken`
// and the like) inject from an injectable of the container, for whoever calls
// them, which is why they cannot serve a token bound to scope.

// The factories and their computeds are remembered for as long as the `di`
// is, by the token and then by each argument in turn, so that asking again is
// a lookup, as it is for the helpers that are injected.
//
// An argument is told from another as a `Map` tells its keys: a primitive by
// its value, and an object or a function by its reference. One that is an
// object or a function is held weakly, so that a computed is let go of with
// an argument it was for: an object made anew for each read gets a computed
// of its own each time, and none of them is kept.
const nodesByDi = new WeakMap();

const getNode = (di, flavor, injectionToken) => {
  let byFlavor = nodesByDi.get(di);

  if (byFlavor === undefined) {
    byFlavor = new Map();
    nodesByDi.set(di, byFlavor);
  }

  let byToken = byFlavor.get(flavor);

  if (byToken === undefined) {
    byToken = new Map();
    byFlavor.set(flavor, byToken);
  }

  let node = byToken.get(injectionToken);

  if (node === undefined) {
    node = { factory: undefined, ofArguments: getNodeOfArguments() };
    byToken.set(injectionToken, node);
  }

  return node;
};

const getNodeOfArguments = () => ({
  computed: undefined,
  byPrimitive: undefined,
  byReference: undefined,
});

const getComputed = (ofArguments, args, create) => {
  let current = ofArguments;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const type = typeof arg;

    let next;

    if ((type === 'object' && arg !== null) || type === 'function') {
      if (current.byReference === undefined) {
        current.byReference = new WeakMap();
      }

      next = current.byReference.get(arg);

      if (next === undefined) {
        next = getNodeOfArguments();
        current.byReference.set(arg, next);
      }
    } else {
      if (current.byPrimitive === undefined) {
        current.byPrimitive = new Map();
      }

      next = current.byPrimitive.get(arg);

      if (next === undefined) {
        next = getNodeOfArguments();
        current.byPrimitive.set(arg, next);
      }
    }

    current = next;
  }

  if (current.computed === undefined) {
    current.computed = create();
  }

  return current.computed;
};

// The same atom the injected helpers observe, which the callbacks of
// registration and deregistration report changes to.
const getAtom = (di, injectionToken) => {
  const atomsByToken = di.inject(atomsByTokenInjectable)();

  let atom = atomsByToken.get(injectionToken);

  if (atom === undefined) {
    atom = createAtom(`reactivity-for-${injectionToken.id}`);
    atomsByToken.set(injectionToken, atom);
  }

  return atom;
};

const computedInjectOfDiFor =
  ({ flavor, methodInDi }) =>
  (di, injectionToken) => {
    const node = getNode(di, flavor, injectionToken);

    if (node.factory === undefined) {
      const atom = getAtom(di, injectionToken);
      const inject = di[methodInDi](injectionToken);

      node.factory = (...args) =>
        getComputed(node.ofArguments, args, () =>
          computed(() => {
            atom.reportObserved();

            return inject(...args);
          }),
        ).get();
    }

    return node.factory;
  };

const computedInjectMany = computedInjectOfDiFor({
  flavor: 'many',
  methodInDi: 'injectMany',
});

const computedInjectManyWithMeta = computedInjectOfDiFor({
  flavor: 'many-with-meta',
  methodInDi: 'injectManyWithMeta',
});

const computedInjectMaybe = computedInjectOfDiFor({
  flavor: 'maybe',
  methodInDi: 'injectMaybe',
});

const computedInjectMaybeWithMeta = computedInjectOfDiFor({
  flavor: 'maybe-with-meta',
  methodInDi: 'injectMaybeWithMeta',
});

// The settled kind: every contribution, with a promise among them left out
// until it settles, and its value in its place from then on. What a promise
// rejected with is thrown to whoever reads.
//
// What has settled is remembered with the factory, so for as long as the `di`
// is, and observed, so that a promise settling is a change like any other.
const computedInjectManySettledWithMeta = (di, injectionToken) => {
  const node = getNode(di, 'many-settled-with-meta', injectionToken);

  if (node.factory === undefined) {
    const getRaw = computedInjectManyWithMeta(di, injectionToken);
    const settledByPromise = observable.map([], { deep: false });
    const awaited = new WeakSet();

    node.factory = (...args) => {
      const settled = [];
      const raw = getRaw(...args);

      for (let i = 0; i < raw.length; i++) {
        const { instance, meta } = raw[i];

        if (!(instance instanceof Promise)) {
          settled.push(raw[i]);

          continue;
        }

        if (!awaited.has(instance)) {
          awaited.add(instance);

          instance.then(
            action(value => {
              settledByPromise.set(instance, { status: 'fulfilled', value });
            }),

            action(reason => {
              settledByPromise.set(instance, { status: 'rejected', reason });
            }),
          );
        }

        const result = settledByPromise.get(instance);

        if (result === undefined) {
          continue;
        }

        if (result.status === 'rejected') {
          throw result.reason;
        }

        settled.push({ instance: result.value, meta });
      }

      return settled;
    };
  }

  return node.factory;
};

const computedInjectManySettled = (di, injectionToken) => {
  const node = getNode(di, 'many-settled', injectionToken);

  if (node.factory === undefined) {
    const getSettledWithMeta = computedInjectManySettledWithMeta(
      di,
      injectionToken,
    );

    node.factory = (...args) =>
      getSettledWithMeta(...args).map(({ instance }) => instance);
  }

  return node.factory;
};

// A member of a mixin is a function of the `di` it is read from.
const asMember = computedInject => di => injectionToken =>
  computedInject(di, injectionToken);

export const computedInjectMixin = getDiMixin({
  id: 'computed-inject',

  members: {
    computedInjectMany: asMember(computedInjectMany),
    computedInjectManyWithMeta: asMember(computedInjectManyWithMeta),
    computedInjectMaybe: asMember(computedInjectMaybe),
    computedInjectMaybeWithMeta: asMember(computedInjectMaybeWithMeta),
    computedInjectManySettled: asMember(computedInjectManySettled),

    computedInjectManySettledWithMeta: asMember(
      computedInjectManySettledWithMeta,
    ),
  },
});
