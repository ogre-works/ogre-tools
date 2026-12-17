export const isArray: (value: unknown) => value is any[];
export const isEmpty: (value: unknown) => boolean;
export const isFunction: (value: unknown) => value is (...args: any[]) => any;
export const isObject: (value: unknown) => value is object;
export const isPlainObject: (value: unknown) => value is Record<string, any>;
export const isString: (value: unknown) => value is string;
export const isUndefined: (value: unknown) => value is undefined;
export const negate: <Args extends any[]>(
  predicate: (...args: Args) => unknown,
) => (...args: Args) => boolean;
export const overSome: <Args extends any[]>(
  predicates: ((...args: Args) => unknown)[],
) => (...args: Args) => boolean;
