import { HttpService } from '@nestjs/axios';
import { Test } from '@nestjs/testing';
import {
  localAxiosTrickle,
  expectTrickleDeadline,
} from '../common/http-trickle.spec-helper';
import { IntegrationsTestService } from './integrations-test.service';
import { IntegrationsCredentialsService } from './integrations-credentials.service';
import { IntegrationsMessagingTestService } from './integrations-messaging-test.service';

// Probe implementations are compiled even where admission currently refuses activation.
// Existing integrations-test.service.spec.ts separately preserves the public gates.
describe('integration HTTP connection-test absolute deadlines', () => {
  let wire: Awaited<ReturnType<typeof localAxiosTrickle>>;
  beforeEach(async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    wire = await localAxiosTrickle();
  });
  afterEach(async () => {
    await wire.cleanup();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it.each(['testMpesa', 'testAirtel', 'testStripe'] as const)(
    '%s aborts a never-ending body at 10000ms',
    async (method) => {
      const module = await Test.createTestingModule({
        providers: [
          IntegrationsTestService,
          { provide: HttpService, useValue: new HttpService() },
          { provide: IntegrationsCredentialsService, useValue: {} },
          { provide: IntegrationsMessagingTestService, useValue: {} },
        ],
      }).compile();
      const service = module.get(IntegrationsTestService);
      const outcome = await expectTrickleDeadline(
        wire,
        10000,
        service[method]({
          consumer_key: 'test',
          consumer_secret: 'test',
          api_key: 'test',
          api_secret: 'test',
          secret_key: 'sk_test_deadline',
        }),
      );
      expect(outcome.value).toEqual({
        success: false,
        error: 'Connection test failed',
      });
      await module.close();
    },
  );

  it.each(['probeAfricasTalking', 'testWhatsapp'] as const)(
    '%s aborts a never-ending body at 10000ms',
    async (method) => {
      const service = new IntegrationsMessagingTestService(new HttpService());
      const pending =
        method === 'testWhatsapp'
          ? service.testWhatsapp({
              accessToken: 'test-token',
              phoneNumberId: '123',
            })
          : service['probeAfricasTalking']('test-key', 'sandbox', true);
      const outcome = await expectTrickleDeadline(wire, 10000, pending);
      expect(outcome.value).toMatchObject({ success: false });
    },
  );
});
