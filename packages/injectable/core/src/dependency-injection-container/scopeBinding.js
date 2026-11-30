// Tokens bound to scope: a contribution to one is there only for what is
// registered in the scope that contributed it, or in a scope within that one.
// A scope is an injectable that registered others; the container is the
// outermost scope, and what it contributes is there for everything.
//
// Nothing here is reached for a token that is not bound to scope: every caller
// branches on `boundToScope` first, so the common paths stay as they were.

const EMPTY = Object.freeze([]);

// The party a specific injectable injects a `.for()` child through carries the
// binding of the family, so both are told by the one flag on the token.
export const isBoundToScope = token => token?.boundToScope === true;

// The contributions to a token bound to scope, by the scope that contributed
// them, so that what is there for a consumer is found by walking the scopes
// the consumer is within, not by asking each contribution. Built when first
// asked for, and forgotten when a contribution comes or goes.
const contributionsByScopeOfSet = new WeakMap();

export const forgetScopesOfContributions = set => {
  contributionsByScopeOfSet.delete(set);
};

export const scopeBindingFor = ({
  injectableAndRegistrationContext,
  injectablesByInjectionToken,
  getInjectionTokenOf,
}) => {
  // The injectable that registered the given one, or undefined when the
  // container did: the container is in the scope chain of everything.
  const getScopeOf = injectable => {
    const context = injectableAndRegistrationContext.get(injectable);
    const parent = context?.[context.length - 1]?.injectable;

    return !parent || parent.aliasType === 'container' ? undefined : parent;
  };

  // Whether the scope is the node itself or a scope the node is within. An
  // imperative override stands in for what was registered, which is what the
  // registration tree knows. A node never registered — the container root, or
  // the token that stands in as the injecting party of an injectMany's
  // elements — is within nothing but the container.
  const isWithin = (node, scope) => {
    if (scope === undefined) {
      return true;
    }

    let current = node?.overriddenInjectable || node;

    while (current !== undefined) {
      if (current === scope) {
        return true;
      }

      current = getScopeOf(current);
    }

    return false;
  };

  // What a contribution or a decorator is there for: everything within the
  // scope it was registered in.
  const isThereFor = (node, registered) =>
    isWithin(node, getScopeOf(registered));

  const getContributionsByScope = registered => {
    let contributions = contributionsByScopeOfSet.get(registered);

    if (contributions === undefined) {
      const byScope = new Map();
      const order = new Map();

      for (const injectable of registered) {
        const scope = getScopeOf(injectable);
        const ofScope = byScope.get(scope);

        if (ofScope === undefined) {
          byScope.set(scope, [injectable]);
        } else {
          ofScope.push(injectable);
        }

        order.set(injectable, order.size);
      }

      contributions = { byScope, order };
      contributionsByScopeOfSet.set(registered, contributions);
    }

    return contributions;
  };

  // The contributions to a token bound to scope that are there for the
  // consumer, in the order they were registered: those of the consumer
  // itself, of each scope it is within, and of the container. What is
  // returned is shared, and not to be changed.
  const getVisibleInjectables = (token, consumer) => {
    const registered = injectablesByInjectionToken.get(token);

    if (!registered || registered.size === 0) {
      return EMPTY;
    }

    const { byScope, order } = getContributionsByScope(registered);

    let visible = byScope.get(undefined);
    let isOfManyScopes = false;
    let current = consumer?.overriddenInjectable || consumer;

    while (current !== undefined) {
      const ofScope = byScope.get(current);

      if (ofScope !== undefined) {
        if (visible === undefined) {
          visible = ofScope;
        } else {
          visible = visible.concat(ofScope);
          isOfManyScopes = true;
        }
      }

      current = getScopeOf(current);
    }

    if (visible === undefined) {
      return EMPTY;
    }

    if (isOfManyScopes) {
      visible.sort((a, b) => order.get(a) - order.get(b));
    }

    return visible;
  };

  // Two contributions can both be there for something only when one's scope is
  // within the other's.
  const canBeSeenTogether = (injectable, otherInjectable) => {
    const scope = getScopeOf(injectable);
    const otherScope = getScopeOf(otherInjectable);

    return isWithin(scope, otherScope) || isWithin(otherScope, scope);
  };

  // Whether decorating, or being called back about, the target follows scope:
  // it does for a token bound to scope, and for a contribution to one.
  const targetIsBoundToScope = target =>
    isBoundToScope(target) || isBoundToScope(getInjectionTokenOf(target));

  return {
    isThereFor,
    getVisibleInjectables,
    canBeSeenTogether,
    targetIsBoundToScope,
  };
};
