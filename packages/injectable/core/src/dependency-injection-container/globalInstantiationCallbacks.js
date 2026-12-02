// Global instantiation callbacks: plain functions added to a container that
// wrap every instantiation in it, told only the namespaced id of what is
// instantiated and deciding when that happens by calling `proceed`.

export const globalInstantiationCallbacksFor = ({ containerId }) => {
  // The callbacks, outermost first, in an array replaced rather than changed,
  // so that an instantiation keeps to the callbacks there were when it began.
  // `undefined` when none are installed, which is what lets the instantiation
  // path skip this machinery entirely.
  //
  // Each add gets an entry of its own, so that its disposer removes exactly
  // that add even when the same function has been added more than once.
  let entries = [];
  let callbacks = undefined;

  const setEntries = newEntries => {
    entries = newEntries;

    callbacks =
      newEntries.length === 0
        ? undefined
        : newEntries.map(entry => entry.callback);
  };

  return {
    getGlobalInstantiationCallbacks: () => callbacks,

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

// Runs an instantiation under the global instantiation callbacks, the first
// added outermost, each proceeding with the next and the last with the
// instantiation itself.
//
// Each callback has a proceed of its own, guarded alike: what an outer callback
// proceeds with is the callbacks within it, which must run once, and within it,
// as surely as the instantiation itself.
export const instantiateUnderGlobalInstantiationCallbacks = (
  callbacks,
  id,
  instantiate,
) => instantiateUnderCallbacksFrom(callbacks, 0, id, instantiate);

const instantiateUnderCallbacksFrom = (callbacks, index, id, instantiate) =>
  instantiateUnderCallback(
    callbacks[index],
    id,
    index === callbacks.length - 1
      ? instantiate
      : () =>
          instantiateUnderCallbacksFrom(callbacks, index + 1, id, instantiate),
  );

// Runs an instantiation under one global instantiation callback.
//
// The callback only gets to say when the instantiation happens. The di, the
// params and the instance stay here: an instance may well be a secret, and a
// callback that cannot see one cannot leak or replace it either.
const instantiateUnderCallback = (callback, id, instantiate) => {
  let instance;
  let proceeded = false;
  let instantiated = false;
  let returned = false;
  let failed = false;
  let failure;
  let refusal;

  const proceed = () => {
    if (proceeded) {
      // Kept as well as thrown: a callback catching it would otherwise have
      // the inject go on as if it had proceeded only once.
      refusal = new Error(
        `Tried to proceed with the instantiation of "${id}" more than once.`,
      );

      throw refusal;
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

  let returnValue;

  try {
    returnValue = callback(id, proceed);
  } finally {
    returned = true;
  }

  // What the callback returns is never handed on: it is looked at only to
  // tell an async callback. An inject is synchronous, so such a callback
  // counts as having returned at its first await, and what it does after that
  // is its own.
  const isAsync = isThenable(returnValue);

  if (isAsync && (failed || refusal || !instantiated)) {
    // The inject throws for the callback here. Its promise rejects with the
    // same, or, when the callback threw before proceeding, with an error the
    // inject could only wait for, and tells of in its message instead: handled
    // either way, as an unhandled rejection ends a process.
    returnValue.then(undefined, () => {});
  }

  if (failed) {
    // An async callback could not have rethrown the error of the
    // instantiation, wrapped or not, other than as a rejection of its
    // promise: the inject throws it as it is.
    if (isAsync) {
      throw failure;
    }

    throw new Error(
      `A global instantiation callback swallowed the error of instantiating "${id}".`,
      { cause: failure },
    );
  }

  if (refusal) {
    throw refusal;
  }

  if (!instantiated) {
    throw new Error(
      isAsync
        ? `A global instantiation callback returned a promise without "${id}" having been instantiated: it either threw or awaited before proceeding, and an inject is synchronous, so a callback must proceed before its first await.`
        : `A global instantiation callback returned without "${id}" having been instantiated.`,
    );
  }

  return instance;
};

const isThenable = value =>
  value !== null &&
  (typeof value === 'object' || typeof value === 'function') &&
  typeof value.then === 'function';
