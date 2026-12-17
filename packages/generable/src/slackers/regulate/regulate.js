import { curry } from '@ogre-tools/fp';
import delay from '../../shared/delay/delay';

export default curry((regulationMilliseconds, iterable) =>
  (async function* () {
    for await (const i of iterable) {
      yield i;
      await delay(regulationMilliseconds, undefined);
    }
  })(),
);
