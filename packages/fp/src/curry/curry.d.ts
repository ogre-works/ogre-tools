export interface Curried2<A, B, Result> {
  (a: A): (b: B) => Result;
  (a: A, b: B): Result;
}

export interface Curried3<A, B, C, Result> {
  (a: A): Curried2<B, C, Result>;
  (a: A, b: B): (c: C) => Result;
  (a: A, b: B, c: C): Result;
}

export interface Curry {
  <A, Result>(toBeCurried: (a: A) => Result): (a: A) => Result;
  <A, B, Result>(toBeCurried: (a: A, b: B) => Result): Curried2<A, B, Result>;
  <A, B, C, Result>(toBeCurried: (a: A, b: B, c: C) => Result): Curried3<
    A,
    B,
    C,
    Result
  >;
}

export const curry: Curry;
