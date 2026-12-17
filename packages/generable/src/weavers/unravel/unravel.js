import asStream from '../../publishers/asStream/asStream';
import { over, pipeline } from '@ogre-tools/fp';

export default (...outputIterables) =>
  inputIterable =>
    pipeline(inputIterable, asStream, over(outputIterables));
