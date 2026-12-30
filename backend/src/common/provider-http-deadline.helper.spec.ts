import { HttpService } from '@nestjs/axios';
import { providerAxios, providerHttp } from './provider-http-deadline.helper';
import {
  localAxiosTrickle,
  expectTrickleDeadline,
} from './http-trickle.spec-helper';
import { ProviderEgressTimeoutError } from './provider-egress-deadline.helper';

// INV-SEC-098 / INV-SEC-125: every censused wrapper shape owns a live abort signal.
describe('censused shared provider transport', () => {
  it.each(['axios-get', 'axios-post', 'http-get', 'http-post'])(
    '%s tears down a real never-ending HTTP body within its budget',
    async (shape) => {
      jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
      const wire = await localAxiosTrickle();
      const http = new HttpService();
      const config = { timeout: 10000 };
      const url = 'https://constant-provider.example/probe';
      try {
        const operation =
          shape === 'axios-get'
            ? providerAxios.get(url, config)
            : shape === 'axios-post'
              ? providerAxios.post(url, {}, config)
              : shape === 'http-get'
                ? providerHttp.get(http, url, config)
                : providerHttp.post(http, url, {}, config);
        const outcome = await expectTrickleDeadline(wire, 10000, operation);
        expect(outcome.error).toBeInstanceOf(ProviderEgressTimeoutError);
        expect(wire.requests).toHaveLength(1);
        expect(wire.requests[0].timeout).toBe(10000);
      } finally {
        await wire.cleanup();
        jest.clearAllTimers();
        jest.useRealTimers();
      }
    },
  );
});
