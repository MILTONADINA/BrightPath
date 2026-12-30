import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  assertMetaOwnership,
  type MetaFetch,
} from './settings-comms-whatsapp-claim.helper';
import { localHttpTrickle } from '../common/local-http-trickle.spec-helper';

// INV-SEC-125: refusal must abort a body that is intentionally not consumed.
describe('Meta ownership refused-body cleanup', () => {
  beforeEach(() =>
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }),
  );
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it.each([302, 403, 503])(
    'aborts an unconsumed never-ending %s body before releasing its deadline',
    async (status) => {
      const wire = await localHttpTrickle(status);
      let signal: AbortSignal | undefined;
      const fetchImpl: MetaFetch = (_url, init) => {
        signal = init.signal;
        return fetch(wire.url, { ...init, redirect: 'manual' });
      };
      try {
        await expect(
          assertMetaOwnership(
            { phoneNumberId: '123', accessToken: 'local-test-token' },
            fetchImpl,
          ),
        ).rejects.toBeInstanceOf(
          status >= 500 ? ServiceUnavailableException : ForbiddenException,
        );
        expect(signal?.aborted).toBe(true);
        await wire.flushUntil(() => wire.closed === 1);
        expect(jest.getTimerCount()).toBe(0);
        await jest.advanceTimersByTimeAsync(10000);
        expect(wire.chunks).toBe(1);
      } finally {
        await wire.cleanup();
      }
    },
  );
});
