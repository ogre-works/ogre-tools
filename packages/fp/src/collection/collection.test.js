import {
  add,
  castArray,
  every,
  filter,
  flatten,
  forEach,
  invokeMap,
  map,
  nth,
  over,
  range,
  reduce,
  reject,
  some,
  tap,
  uniq,
} from './collection';

const isEven = x => x % 2 === 0;

describe('collection', () => {
  it.each([
    ['map', () => map(x => x * 2)([1, 2]), [2, 4]],
    ['map with path', () => map('a.b', [{ a: { b: 1 } }]), [1]],
    ['map for object', () => map(x => x * 2, { a: 1, b: 2 }), [2, 4]],
    ['map for string', () => map(x => x, 'ab'), ['a', 'b']],
    ['map for null', () => map(x => x, null), []],
    ['map passes only item', () => map((...args) => args, ['a']), [['a']]],
    ['filter', () => filter(isEven)([1, 2]), [2]],
    ['reject', () => reject(isEven)([1, 2]), [1]],
    ['some', () => some(isEven)([1, 2]), true],
    ['some with path', () => some('done', [{ done: false }]), false],
    ['every', () => every(isEven)([1, 2]), false],
    ['reduce', () => reduce((a, b) => a + b, 10)([1, 2]), 13],
    ['reduce for null', () => reduce((a, b) => a + b, 10, null), 10],
    ['flatten by one level', () => flatten([1, [2, [3]]]), [1, 2, [3]]],
    ['castArray for array', () => castArray([1]), [1]],
    ['castArray for undefined', () => castArray(undefined), [undefined]],
    ['nth', () => nth(1)(['a', 'b']), 'b'],
    ['nth from end', () => nth(-1, ['a', 'b']), 'b'],
    ['uniq', () => uniq([1, 2, 1]), [1, 2]],
    ['range', () => range(1, 4), [1, 2, 3]],
    ['over', () => over([x => x + 1, x => x * 2])(3), [4, 6]],
    ['add', () => add(1)(2), 3],
    ['tap returns the value', () => tap(() => 'irrelevant')('a'), 'a'],
  ])('%s', (_, act, expected) => {
    expect(act()).toEqual(expected);
  });

  it('invokeMap calls the method with the item as context', () => {
    const item = {
      value: 'some-value',

      getValue() {
        return this.value;
      },
    };

    expect(invokeMap('getValue')([item])).toEqual(['some-value']);
  });

  it('tap calls the callback with the value', () => {
    const callback = jest.fn();

    tap(callback, 'some-value');

    expect(callback.mock.calls).toEqual([['some-value']]);
  });

  it('forEach returns the original collection', () => {
    const items = [1, 2];

    expect(forEach(() => {}, items)).toBe(items);
  });

  it('forEach stops when the callback returns false', () => {
    const callback = jest.fn(() => false);

    forEach(callback, [1, 2]);

    expect(callback.mock.calls).toEqual([[1]]);
  });
});
