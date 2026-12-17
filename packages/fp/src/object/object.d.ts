type PropertyPath = PropertyKey | readonly PropertyKey[];

interface GetFunction {
  (path: PropertyPath): (object: unknown) => any;
  (path: PropertyPath, object: unknown): any;
}

interface HasFunction {
  (path: PropertyPath): (object: unknown) => boolean;
  (path: PropertyPath, object: unknown): boolean;
}

export const get: GetFunction;
export const has: HasFunction;
export const keys: (object: object | null | undefined) => string[];
export const values: <T>(
  object: Record<string, T> | readonly T[] | null | undefined,
) => T[];
export const toPairs: <T>(
  object: Record<string, T> | readonly T[] | null | undefined,
) => [string, T][];
export const fromPairs: <T>(
  pairs: readonly (readonly [PropertyKey, T])[] | null | undefined,
) => Record<string, T>;
