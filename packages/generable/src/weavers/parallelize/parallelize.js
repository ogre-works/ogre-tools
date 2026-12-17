import { every, flow, invokeMap, map, negate, some } from '@ogre-tools/fp';
import getIterator from '../../shared/getIterator/getIterator';

export default (...iterables) => {
  const iterators = getIterators(iterables);

  return allAreSync(iterables)
    ? (function* () {
        for (
          let nextArray = getNextArraySync(iterators);
          none('done', nextArray);
          nextArray = getNextArraySync(iterators)
        ) {
          yield map('value', nextArray);
        }
      })()
    : (async function* () {
        for (
          let nextArray = await getNextArrayAsync(iterators);
          none('done', nextArray);
          nextArray = await getNextArrayAsync(iterators)
        ) {
          yield map('value', nextArray);
        }
      })();
};

const none = negate(some);

const getIterators = map(getIterator);

const allAreSync = every(iterable => Symbol.iterator in iterable);

const getNextArraySync = invokeMap('next');

const getNextArrayAsync = flow(invokeMap('next'), nextPromises =>
  Promise.all(nextPromises),
);
