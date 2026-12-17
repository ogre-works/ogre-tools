import { flow, pipelineBreak } from './src/flow/flow';
import isPromise from './src/isPromise/isPromise';
import isPrimitive from './src/isPrimitive/isPrimitive';
import { pipeline } from './src/pipeline/unsafePipeline/pipeline';
import { safePipeline } from './src/pipeline/safePipeline/safePipeline';
import mapValuesDeep from './src/mapValuesDeep/mapValuesDeep';
import getSafeFrom from './src/getSafeFrom/getSafeFrom';
import getFrom from './src/getFrom/getFrom';
import { firstMatchValue } from './src/firstMatchValue/firstMatchValue';
import { DeepMap } from './src/deepMap/deepMap';
import {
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

export {
  flow,
  isPromise,
  isPrimitive,
  pipeline,
  pipelineBreak,
  safePipeline,
  mapValuesDeep,
  getFrom,
  getSafeFrom,
  firstMatchValue,
  DeepMap,
  replaceTagsWithValues,
  replaceTagsWithValuesUnsafe,
};
