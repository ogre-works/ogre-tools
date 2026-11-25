import { computed, createAtom } from 'mobx';
import { atomsByTokenInjectable } from './computedInjectMany';

// Reactive injects for tokens bound to scope. A token bound to scope is
// resolved by where the injecting party is registered, and the helpers that
// are injected (`computedInjectMany2InjectionToken` and the like) inject from
// an injectable of the container, for whoever calls them. So these take the
// `di` of the party itself, and inject through it: what is there for that
// party is what it gets, and what it did not declare as a consumption is
// refused, as for any inject of its own.

const computedKey = Symbol('computed');

// The factories and their computeds are remembered for as long as the `di`
// is, by the token and then by each argument, so that asking again is a
// lookup, as it is for the helpers that are injected.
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
    node = { factory: undefined, byArgument: new Map() };
    byToken.set(injectionToken, node);
  }

  return node;
};

const getComputed = (byArgument, args, create) => {
  let current = byArgument;

  for (let i = 0; i < args.length; i++) {
    let next = current.get(args[i]);

    if (next === undefined) {
      next = new Map();
      current.set(args[i], next);
    }

    current = next;
  }

  let existing = current.get(computedKey);

  if (existing === undefined) {
    existing = create();
    current.set(computedKey, existing);
  }

  return existing;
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

const computedInjectForBound2For =
  ({ flavor, methodInDi }) =>
  (di, injectionToken) => {
    const node = getNode(di, flavor, injectionToken);

    if (node.factory === undefined) {
      const atom = getAtom(di, injectionToken);
      const inject = di[methodInDi](injectionToken);

      node.factory = (...args) =>
        getComputed(node.byArgument, args, () =>
          computed(() => {
            atom.reportObserved();

            return inject(...args);
          }),
        ).get();
    }

    return node.factory;
  };

export const computedInjectManyForBound2 = computedInjectForBound2For({
  flavor: 'many',
  methodInDi: 'injectMany',
});

export const computedInjectManyWithMetaForBound2 = computedInjectForBound2For({
  flavor: 'many-with-meta',
  methodInDi: 'injectManyWithMeta',
});

export const computedInjectMaybeForBound2 = computedInjectForBound2For({
  flavor: 'maybe',
  methodInDi: 'injectMaybe',
});

export const computedInjectMaybeWithMetaForBound2 = computedInjectForBound2For({
  flavor: 'maybe-with-meta',
  methodInDi: 'injectMaybeWithMeta',
});
