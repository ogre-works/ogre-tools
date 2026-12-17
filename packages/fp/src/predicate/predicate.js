export const hasOwn = (object, key) =>
  Object.prototype.hasOwnProperty.call(object, key);

const getTag = value => Object.prototype.toString.call(value);

const toSource = func => Function.prototype.toString.call(func);

export const isArray = Array.isArray;

export const isUndefined = value => value === undefined;

export const isFunction = value => typeof value === 'function';

export const isObject = value =>
  value !== null && (typeof value === 'object' || isFunction(value));

export const isString = value =>
  typeof value === 'string' || getTag(value) === '[object String]';

// Constructors are compared by source to support objects from other realms, e.g. iframes.
export const isPlainObject = value => {
  if (getTag(value) !== '[object Object]') {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  if (prototype === null) {
    return true;
  }

  return (
    hasOwn(prototype, 'constructor') &&
    isFunction(prototype.constructor) &&
    toSource(prototype.constructor) === toSource(Object)
  );
};

export const isEmpty = value => {
  if (value === null || value === undefined) {
    return true;
  }

  if (isArray(value) || isString(value)) {
    return value.length === 0;
  }

  if (['[object Map]', '[object Set]'].includes(getTag(value))) {
    return value.size === 0;
  }

  return Object.keys(value).length === 0;
};

export const negate =
  predicate =>
  (...args) =>
    !predicate(...args);

export const overSome =
  predicates =>
  (...args) =>
    predicates.some(predicate => predicate(...args));
