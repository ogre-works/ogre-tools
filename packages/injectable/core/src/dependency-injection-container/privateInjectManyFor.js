export const privateInjectManyFor =
  ({
    getInjectablesToInject,
    getInject,
    namespacedIdByInjectableMap,
    injectingPartyOfElements,
  }) =>
  ({ withMeta }) =>
  ({ alias, instantiationParameters, injectingInjectable }) => {
    const inject = getInject();

    if (alias.boundToScope === true) {
      return injectManyBoundToScope(
        inject,
        getInjectablesToInject(alias, injectingInjectable),
        alias,
        instantiationParameters,
        injectingInjectable,
        withMeta,
        namespacedIdByInjectableMap,
        injectingPartyOfElements,
      );
    }

    const relatedInjectables = getInjectablesToInject(
      alias,
      injectingInjectable,
    );

    const n = relatedInjectables.length;

    if (n === 0) {
      return [];
    }

    const result = new Array(n);

    // The arg object is reused across iterations — privateInjectFor
    // destructures it on entry and never retains a reference, so mutating
    // .alias between calls is safe.
    const arg = {
      alias: undefined,
      instantiationParameters,
      injectingInjectable: alias,
    };

    if (withMeta) {
      for (let i = 0; i < n; i++) {
        const injectable = relatedInjectables[i];
        arg.alias = injectable;
        const instance = inject(arg);
        result[i] = {
          instance,
          meta: { id: namespacedIdByInjectableMap.get(injectable) },
        };
      }
    } else {
      for (let i = 0; i < n; i++) {
        arg.alias = relatedInjectables[i];
        result[i] = inject(arg);
      }
    }

    return result;
  };

// The elements of a token bound to scope are injected with the token standing
// in as the injecting party, as any elements are. What is decorated by scope
// needs the party that asked, which is held for the duration: elements are
// injected synchronously, and an injectMany within one holds its own.
const injectManyBoundToScope = (
  inject,
  visibleInjectables,
  alias,
  instantiationParameters,
  injectingInjectable,
  withMeta,
  namespacedIdByInjectableMap,
  injectingPartyOfElements,
) => {
  const n = visibleInjectables.length;

  if (n === 0) {
    return [];
  }

  const result = new Array(n);
  const previous = injectingPartyOfElements.current;

  injectingPartyOfElements.current = injectingInjectable;

  try {
    for (let i = 0; i < n; i++) {
      const injectable = visibleInjectables[i];

      const instance = inject({
        alias: injectable,
        instantiationParameters,
        injectingInjectable: alias,
      });

      result[i] = withMeta
        ? {
            instance,
            meta: { id: namespacedIdByInjectableMap.get(injectable) },
          }
        : instance;
    }
  } finally {
    injectingPartyOfElements.current = previous;
  }

  return result;
};
