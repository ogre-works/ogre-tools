import {
  isArray,
  isPlainObject,
  negate,
  overSome,
} from '../predicate/predicate';
import isPromise from '../isPromise/isPromise';

export default negate(overSome([isPlainObject, isArray, isPromise]));
