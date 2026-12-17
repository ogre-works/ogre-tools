import { curry } from '../curry/curry';
import { get } from '../object/object';

export default curry((dictionary, propertyName) =>
  get(propertyName, dictionary),
);
