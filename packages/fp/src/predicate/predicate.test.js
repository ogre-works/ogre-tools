import {
  isEmpty,
  isFunction,
  isObject,
  isPlainObject,
  isString,
  negate,
  overSome,
} from './predicate';

class SomeClass {}

describe('predicate', () => {
  it.each([
    ['null', null, true],
    ['undefined', undefined, true],
    ['number', 42, true],
    ['empty string', '', true],
    ['string', 'a', false],
    ['empty array', [], true],
    ['array', [undefined], false],
    ['empty object', {}, true],
    ['object', { a: undefined }, false],
    ['empty set', new Set(), true],
    ['set', new Set([1]), false],
    ['empty map', new Map(), true],
    ['map', new Map([[1, 1]]), false],
  ])('isEmpty for %s', (_, value, expected) => {
    expect(isEmpty(value)).toBe(expected);
  });

  it.each([
    ['object', {}, true],
    ['object without prototype', Object.create(null), true],
    ['object with custom prototype', Object.create({}), false],
    ['class instance', new SomeClass(), false],
    ['array', [], false],
    ['promise', Promise.resolve(), false],
    ['null', null, false],
  ])('isPlainObject for %s', (_, value, expected) => {
    expect(isPlainObject(value)).toBe(expected);
  });

  it.each([
    ['isObject for object', isObject({}), true],
    ['isObject for function', isObject(() => {}), true],
    ['isObject for null', isObject(null), false],
    ['isFunction for class', isFunction(SomeClass), true],
    ['isFunction for object', isFunction({}), false],
    ['isString for string', isString(''), true],
    ['isString for number', isString(1), false],
    ['negate', negate((a, b) => a === b)(1, 2), true],
    ['overSome when some match', overSome([x => x > 1, x => x < 0])(2), true],
    ['overSome when none match', overSome([x => x > 1, x => x < 0])(1), false],
  ])('%s', (_, actual, expected) => {
    expect(actual).toBe(expected);
  });
});
