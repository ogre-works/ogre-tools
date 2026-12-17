import { fromPairs, get, has, keys, toPairs, values } from './object';

describe('object', () => {
  const object = { a: [{ b: undefined, c: 1 }], 'a.b': 2 };

  it.each([
    ['get with dots', () => get('a.0.c')(object), 1],
    ['get with brackets', () => get('a[0].c', object), 1],
    ['get with quoted brackets', () => get('["a"][0].c', object), 1],
    ['get with array', () => get(['a', 0, 'c'], object), 1],
    ['get prefers a direct key', () => get('a.b', object), 2],
    ['get for missing path', () => get('x.y.z', object), undefined],
    ['get for undefined', () => get('a', undefined), undefined],
    ['has', () => has('a[0].c')(object), true],
    ['has for undefined value', () => has('a[0].b', object), true],
    ['has for missing path', () => has('a[0].x', object), false],
    ['has for inherited property', () => has('toString', object), false],
    ['has for undefined', () => has('a', undefined), false],
    ['keys', () => keys({ a: 1 }), ['a']],
    ['keys for null', () => keys(null), []],
    ['values', () => values({ a: 1 }), [1]],
    ['values for null', () => values(null), []],
    ['toPairs', () => toPairs({ a: 1 }), [['a', 1]]],
    ['toPairs for map', () => toPairs(new Map([['a', 1]])), [['a', 1]]],
    ['toPairs for null', () => toPairs(null), []],
    ['fromPairs', () => fromPairs([['a', 1]]), { a: 1 }],
    ['fromPairs for null', () => fromPairs(null), {}],
  ])('%s', (_, act, expected) => {
    expect(act()).toEqual(expected);
  });
});
