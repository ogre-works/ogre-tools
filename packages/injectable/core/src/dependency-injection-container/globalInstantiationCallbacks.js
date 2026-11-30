// Global instantiation callbacks: plain functions added to a container that
// wrap every instantiation in it, told only the namespaced id of what is
// instantiated and deciding when that happens by calling `proceed`.

// Folds the installed global instantiation callbacks into one function with
// the same shape, each wrapping the next and the last wrapping the real
// instantiation. First added is outermost.
//
// Folded once per add/dispose rather than per instantiation, so the cost on
// the instantiation path is one call plus the adapter closures the fold needs
// to carry `proceed` inward — and nothing at all while no callback is
// installed.
const composeInstantiationCallbacks = callbacks => {
  if (callbacks.length === 0) {
    return undefined;
  }

  if (callbacks.length === 1) {
    return callbacks[0];
  }

  return callbacks.reduceRight(
    // A block body, so that what an inner callback returns never reaches the
    // outer one through proceed.
    (inner, callback) => (id, proceed) =>
      callback(id, () => {
        inner(id, proceed);
      }),
  );
};

export const globalInstantiationCallbacksFor = ({ containerId }) => {
  // Global instantiation callbacks, outermost first, and the single composed
  // function they fold into. `undefined` when none are installed, which is
  // what lets the instantiation path skip this machinery entirely.
  //
  // Each add gets an entry of its own, so that its disposer removes exactly
  // that add even when the same function has been added more than once.
  let entries = [];
  let composed = undefined;

  const setEntries = newEntries => {
    entries = newEntries;

    composed = composeInstantiationCallbacks(
      newEntries.map(entry => entry.callback),
    );
  };

  return {
    getGlobalInstantiationCallback: () => composed,

    addGlobalInstantiationCallback: callback => {
      // Refused here, where it was given: added as it is, it would do nothing
      // alone and break some later instantiation beside another callback.
      if (typeof callback !== 'function') {
        throw new Error(
          `Tried to add a global instantiation callback in container "${containerId}", but what was given is not a function.`,
        );
      }

      const entry = { callback };

      setEntries([...entries, entry]);

      return () => {
        if (!entries.includes(entry)) {
          return;
        }

        setEntries(entries.filter(x => x !== entry));
      };
    },
  };
};

// Runs an instantiation under the composed global instantiation callback.
//
// The callback only gets to say when the instantiation happens. The di, the
// params and the instance stay here: an instance may well be a secret, and a
// callback that cannot see one cannot leak or replace it either.
export const instantiateUnderGlobalInstantiationCallback = (
  globalInstantiationCallback,
  id,
  instantiate,
) => {
  let instance;
  let proceeded = false;
  let instantiated = false;
  let returned = false;
  let failed = false;
  let failure;

  const proceed = () => {
    if (proceeded) {
      throw new Error(
        `Tried to proceed with the instantiation of "${id}" more than once.`,
      );
    }

    // A proceed kept past its callback would instantiate outside any inject:
    // its side effects would happen, and the instance would be thrown away.
    if (returned) {
      throw new Error(
        `Tried to proceed with the instantiation of "${id}" after its global instantiation callback had returned.`,
      );
    }

    proceeded = true;

    try {
      instance = instantiate();
    } catch (error) {
      failed = true;
      failure = error;

      throw error;
    }

    instantiated = true;
  };

  try {
    globalInstantiationCallback(id, proceed);
  } finally {
    returned = true;
  }

  if (failed) {
    throw new Error(
      `A global instantiation callback swallowed the error of instantiating "${id}".`,
      { cause: failure },
    );
  }

  if (!instantiated) {
    throw new Error(
      `A global instantiation callback returned without "${id}" having been instantiated.`,
    );
  }

  return instance;
};
