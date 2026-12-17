import { curry } from './curry';

describe('curry', () => {
  it.each([
    ['one at a time', curried => curried(1)(2)(3)],
    ['all at once', curried => curried(1, 2, 3)],
    ['in mixed groups', curried => curried(1)(2, 3)],
    ['with an empty call in between', curried => curried(1)()(2)(3)],
  ])('given arguments %s, calls the function with all of them', (_, call) => {
    const actual = call(curry((a, b, c) => [a, b, c]));

    expect(actual).toEqual([1, 2, 3]);
  });

  it('given partially applied, can be reused', () => {
    const addOne = curry((a, b) => a + b)(1);

    expect([addOne(1), addOne(2)]).toEqual([2, 3]);
  });
});
