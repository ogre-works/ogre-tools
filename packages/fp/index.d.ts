import { Get } from 'type-fest';

interface GetFrom {
  <TDictionary, TPropertyPath extends string>(
    dictionary: TDictionary,
    propertyPath: TPropertyPath,
  ): Get<TDictionary, TPropertyPath>;

  <TDictionary>(dictionary: TDictionary): <TPropertyPath extends string>(
    propertyPath: TPropertyPath,
  ) => Get<TDictionary, TPropertyPath>;
}

export const getFrom: GetFrom;
export const getSafeFrom: GetFrom;
export { firstMatchValue } from './src/firstMatchValue/firstMatchValue';
export {
  pipeline,
  pipelineBreak,
} from './src/pipeline/unsafePipeline/pipeline';
export { safePipeline } from './src/pipeline/safePipeline/safePipeline';

export {
  replaceTagsWithValues,
  replaceTagsWithValuesUnsafe,
} from './src/replaceTagsWithValues/replaceTagsWithValues';

export { curry } from './src/curry/curry';
export {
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
} from './src/collection/collection';
export {
  fromPairs,
  get,
  has,
  keys,
  toPairs,
  values,
} from './src/object/object';
export {
  isArray,
  isEmpty,
  isFunction,
  isObject,
  isPlainObject,
  isString,
  isUndefined,
  negate,
  overSome,
} from './src/predicate/predicate';
