import { curry } from '@ogre-tools/fp';

export default curry(
  (delayMilliseconds, returnValue) =>
    new Promise(resolve => {
      setTimeout(() => resolve(returnValue), delayMilliseconds);
    }),
);
