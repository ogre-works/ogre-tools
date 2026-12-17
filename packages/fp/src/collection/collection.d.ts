type List<T> = ArrayLike<T> | null | undefined;

type Flattened<T> = T extends readonly (infer Item)[] ? Item : T;

interface MapFunction {
  <T, Result>(iteratee: (item: T) => Result): (collection: List<T>) => Result[];
  <Key extends string>(key: Key): <T extends Record<Key, unknown>>(
    collection: List<T>,
  ) => T[Key][];
  <T, Result>(iteratee: (item: T) => Result, collection: List<T>): Result[];
  <Key extends string, T extends Record<Key, unknown>>(
    key: Key,
    collection: List<T>,
  ): T[Key][];
}

interface FlatMapFunction {
  <T, Result>(iteratee: (item: T) => Result): (
    collection: List<T>,
  ) => Flattened<Result>[];
  <Key extends string>(key: Key): <T extends Record<Key, unknown>>(
    collection: List<T>,
  ) => Flattened<T[Key]>[];
  <T, Result>(
    iteratee: (item: T) => Result,
    collection: List<T>,
  ): Flattened<Result>[];
  <Key extends string, T extends Record<Key, unknown>>(
    key: Key,
    collection: List<T>,
  ): Flattened<T[Key]>[];
}

interface FilterFunction {
  <T>(predicate: ((item: T) => unknown) | string): (collection: List<T>) => T[];
  <T>(predicate: ((item: T) => unknown) | string, collection: List<T>): T[];
}

interface MatchFunction {
  <T>(predicate: ((item: T) => unknown) | string): (
    collection: List<T>,
  ) => boolean;
  <T>(predicate: ((item: T) => unknown) | string, collection: List<T>): boolean;
}

interface ReduceFunction {
  <T, Result>(reducer: (accumulated: Result, item: T) => Result): {
    (seed: Result): (collection: List<T>) => Result;
    (seed: Result, collection: List<T>): Result;
  };
  <T, Result>(
    reducer: (accumulated: Result, item: T) => Result,
    seed: Result,
  ): (collection: List<T>) => Result;
  <T, Result>(
    reducer: (accumulated: Result, item: T) => Result,
    seed: Result,
    collection: List<T>,
  ): Result;
}

interface ForEachFunction {
  <T>(callback: (item: T) => unknown): <Collection extends List<T>>(
    collection: Collection,
  ) => Collection;
  <T, Collection extends List<T>>(
    callback: (item: T) => unknown,
    collection: Collection & List<T>,
  ): Collection;
}

interface TapFunction {
  <T>(callback: (value: T) => unknown): (value: T) => T;
  <T>(callback: (value: T) => unknown, value: T): T;
}

interface NthFunction {
  (index: number): <T>(array: List<T>) => T | undefined;
  <T>(index: number, array: List<T>): T | undefined;
}

interface InvokeMapFunction {
  (methodName: string): (collection: List<any>) => any[];
  (methodName: string, collection: List<any>): any[];
}

interface NumberFunction<Result> {
  (first: number): (second: number) => Result;
  (first: number, second: number): Result;
}

export const map: MapFunction;
export const filter: FilterFunction;
export const reject: FilterFunction;
export const some: MatchFunction;
export const every: MatchFunction;
export const reduce: ReduceFunction;
export const forEach: ForEachFunction;
export const tap: TapFunction;
export const nth: NthFunction;
export const invokeMap: InvokeMapFunction;
export const range: NumberFunction<number[]>;
export const add: NumberFunction<number>;
export const flatten: <T>(
  array: readonly T[] | null | undefined,
) => Flattened<T>[];
export const castArray: <T>(value: T | T[]) => T[];
export const uniq: <T>(array: readonly T[] | null | undefined) => T[];
export const over: <T, Result>(
  functions: ((value: T) => Result)[],
) => (value: T) => Result[];
