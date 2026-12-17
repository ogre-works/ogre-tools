import { curry } from '../curry/curry';
import { get, values } from '../object/object';
import { isArray, isFunction, isString } from '../predicate/predicate';

const isArrayLike = collection =>
  isString(collection) ||
  (!!collection &&
    typeof collection === 'object' &&
    Number.isSafeInteger(collection.length) &&
    collection.length >= 0);

const toArray = collection =>
  isArrayLike(collection)
    ? Array.from({ length: collection.length }, (_, index) => collection[index])
    : values(collection);

// Only the item is passed, so that e.g. index does not leak to curried or variadic functions.
const toIteratee = iteratee =>
  isFunction(iteratee) ? item => iteratee(item) : get(iteratee);

export const map = curry((iteratee, collection) => {
  const toMapped = toIteratee(iteratee);

  return toArray(collection).map(item => toMapped(item));
});

export const filter = curry((predicate, collection) => {
  const isMatch = toIteratee(predicate);

  return toArray(collection).filter(item => isMatch(item));
});

export const reject = curry((predicate, collection) => {
  const isMatch = toIteratee(predicate);

  return toArray(collection).filter(item => !isMatch(item));
});

export const some = curry((predicate, collection) => {
  const isMatch = toIteratee(predicate);

  return toArray(collection).some(item => isMatch(item));
});

export const every = curry((predicate, collection) => {
  const isMatch = toIteratee(predicate);

  return toArray(collection).every(item => isMatch(item));
});

export const reduce = curry((reducer, seed, collection) =>
  toArray(collection).reduce(
    (accumulated, item) => reducer(accumulated, item),
    seed,
  ),
);

// Returning false from the callback stops the iteration.
export const forEach = curry((callback, collection) => {
  toArray(collection).every(item => callback(item) !== false);

  return collection;
});

export const flatten = array => (array ?? []).flat();

export const invokeMap = curry((methodName, collection) =>
  map(item => item[methodName](), collection),
);

export const castArray = value => (isArray(value) ? value : [value]);

export const nth = curry(
  (index, array) => array?.[index < 0 ? index + array.length : index],
);

export const uniq = array => [...new Set(array)];

export const range = curry((start, end) =>
  Array.from({ length: Math.max(end - start, 0) }, (_, index) => start + index),
);

export const tap = curry((callback, value) => {
  callback(value);

  return value;
});

export const over = functions => value => functions.map(func => func(value));

export const add = curry((left, right) => left + right);
