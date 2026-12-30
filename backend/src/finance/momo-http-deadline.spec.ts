import { promises as dns } from 'node:dns';
import {
  localAxiosTrickle,
  expectTrickleDeadline,
} from '../common/http-trickle.spec-helper';
import { raiseMomoRequestToPay } from './momo-request-to-pay.helper';

// INV-SEC-125: exercise the real MoMo POST adapter, not just its request fixture.
describe('MoMo installed HTTP adapter deadline', () => {
  it('tears down a never-ending POST body at 15000ms and retains the stable pending reference', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    const wire = await localAxiosTrickle();
    jest
      .spyOn(dns, 'lookup')
      .mockImplementation(async () => [
        { address: '93.184.216.34', family: 4 },
      ]);
    try {
      const outcome = await expectTrickleDeadline(
        wire,
        15000,
        raiseMomoRequestToPay({
          collectionUrl: 'https://provider.example/request-to-pay',
          apiKey: 'local-test-key',
          amount: '25.00',
          currency: 'KES',
          phone: '254700000001',
          reference: 'stable-local-reference',
        }),
      );
      expect(outcome.value).toEqual({
        reference: 'stable-local-reference',
        providerOutcome: 'unknown',
      });
      expect(wire.requests[0].signal).toBeInstanceOf(AbortSignal);
      expect(wire.requests[0].timeout).toBe(15000);
      expect(wire.requests[0].maxRedirects).toBe(0);
      expect(wire.requests[0].proxy).toBe(false);
      expect(wire.requests).toHaveLength(1);
    } finally {
      await wire.cleanup();
      jest.restoreAllMocks();
      jest.clearAllTimers();
      jest.useRealTimers();
    }
  });
});
