export const curry = toBeCurried => {
  const curriedFor = previousArgs =>
    function (...newArgs) {
      const args = [...previousArgs, ...newArgs];

      return args.length >= toBeCurried.length
        ? toBeCurried.apply(this, args)
        : curriedFor(args);
    };

  return curriedFor([]);
};
