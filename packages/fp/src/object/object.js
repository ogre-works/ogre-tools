import { curry } from '../curry/curry';
import { hasOwn, isArray } from '../predicate/predicate';

const isNil = value => value === null || value === undefined;

const pathPartPattern =
  /[^.[\]]+|\[(?:(-?\d+(?:\.\d+)?)|(["'])((?:(?!\2)[^\\]|\\.)*?)\2)\]|(?=(?:\.|\[\])(?:\.|\[\]|$))/g;

const parsePath = path => {
  const parts = [...path.matchAll(pathPartPattern)].map(
    ([match, number, quote, quoted]) =>
      quote ? quoted.replace(/\\(\\)?/g, '$1') : number ?? match,
  );

  return path.startsWith('.') ? ['', ...parts] : parts;
};

const toPathParts = (path, object) => {
  if (isArray(path)) {
    return path;
  }

  const isDirectKey =
    typeof path !== 'string' ||
    !/[.[\]]/.test(path) ||
    (!isNil(object) && path in Object(object));

  return isDirectKey ? [path] : parsePath(path);
};

export const get = curry((path, object) => {
  const parts = toPathParts(path, object);

  return parts.length === 0
    ? undefined
    : parts.reduce((current, part) => current?.[part], object);
});

export const has = curry((path, object) => {
  const parts = toPathParts(path, object);

  let current = object;

  for (const part of parts) {
    if (isNil(current) || !hasOwn(current, part)) {
      return false;
    }

    current = current[part];
  }

  return parts.length > 0;
});

export const keys = object => (isNil(object) ? [] : Object.keys(object));

export const values = object => (isNil(object) ? [] : Object.values(object));

export const toPairs = object => {
  if (isNil(object)) {
    return [];
  }

  return object instanceof Map || object instanceof Set
    ? [...object.entries()]
    : Object.entries(object);
};

export const fromPairs = pairs => Object.fromEntries(pairs ?? []);
