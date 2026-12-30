import { request } from 'node:http';
import { providerEgressGet } from '../common/provider-egress-deadline.helper';
import {
  ProviderEgressRefusedError,
  type EgressTransport,
} from './provider-egress.helper';
import { localHttpTrickle } from '../common/local-http-trickle.spec-helper';

// INV-SEC-081 / INV-SEC-125: refusal must not leave a draining live socket.
describe('provider refusal transport cleanup', () => {
  beforeEach(() =>
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }),
  );
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it.each([302, 199, 600])(
    'destroys a never-ending refused %s response before clearing its deadline',
    async (status) => {
      // 199 is represented at the response boundary because HTTP treats 1xx as informational.
      const wire = await localHttpTrickle(status === 199 ? 200 : status);
      let destroyed = false;
      const transport: EgressTransport = (_options, respond) => {
        const req = request(wire.url, (response) => {
          response.statusCode = status;
          respond(response);
        });
        req.on('close', () => {
          destroyed = req.destroyed;
        });
        return req;
      };
      try {
        await expect(
          providerEgressGet(
            'https://public-provider.example/status',
            { headers: {}, timeoutMs: 8000, deadlineMs: 8000 },
            async () => [{ address: '93.184.216.34', family: 4 }],
            transport,
          ),
        ).rejects.toBeInstanceOf(ProviderEgressRefusedError);
        await wire.flushUntil(() => wire.closed === 1);
        expect(destroyed).toBe(true);
        expect(jest.getTimerCount()).toBe(0);
        await jest.advanceTimersByTimeAsync(8000);
        expect(wire.chunks).toBe(1);
      } finally {
        await wire.cleanup();
      }
    },
  );
});
