export const pipelineBreak = Symbol('pipelineBreak');

const flowFor =
  breakToken =>
  (...functions) => {
    const wrappedFunctions = functions.map(toTentativeAsyncWrapper(breakToken));

    return arg => wrappedFunctions.reduce((value, func) => func(value), arg);
  };

export const flow = flowFor(pipelineBreak);
export const safeFlow = flowFor(undefined);

const isAsync = x => x && !!x.then;

const withTentativeAwait = f => arg =>
  isAsync(arg) ? Promise.resolve(arg).then(f) : f(arg);

const withSkippingForPipelineBreakFor = breakToken => f => arg => {
  if (arg === breakToken) {
    return breakToken;
  }

  return f(arg);
};

const toTentativeAsyncWrapper = breakToken => toBeDecorated =>
  withTentativeAwait(
    withSkippingForPipelineBreakFor(breakToken)(toBeDecorated),
  );
