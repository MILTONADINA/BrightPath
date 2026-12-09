import { EventEmitter } from 'node:events';
import { Test } from '@nestjs/testing';
import {
  runVerificationCeremony,
  assertPublicDestination,
} from '../integrations/integrations-webhooks-ceremony.helper';
import {
  pinnedHttpsPost,
  resolveAndVet,
  type PinnedPost,
  type WebhookResolver,
} from './provider-webhook-delivery.helper';
import { WebhookProcessor } from './processors/webhook.processor';
import { PlatformWebhookTestService } from '../platform/platform-webhook-test.service';
import { PlatformSettingsJsonService } from '../platform/platform-settings-json.service';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import * as admission from '../integrations/webhook-admission.guard';
import {
  makeWebhookPrisma,
  fakeEncryption,
} from '../integrations/testing/webhook-prisma.fixture';

let respond: (res: ReturnType<typeof response>) => void;
let request: ReturnType<typeof makeRequest>;
let dnsImpl: WebhookResolver;
const response = () =>
  Object.assign(new EventEmitter(), {
    statusCode: 200,
    resume: jest.fn(),
    setEncoding: jest.fn(),
  });
const makeRequest = () =>
  Object.assign(new EventEmitter(), { end: jest.fn(), destroy: jest.fn() });
jest.mock('node:https', () => ({
  ...jest.requireActual<typeof import('node:https')>('node:https'),
  request: (_options: unknown, cb: typeof respond) => {
    respond = cb;
    return request;
  },
}));
jest.mock('node:dns', () => ({
  ...jest.requireActual<typeof import('node:dns')>('node:dns'),
  promises: { lookup: (host: string) => dnsImpl(host) },
}));
const url = 'https://hooks.example.com/hook';
const publicAnswer = [{ address: '93.184.216.34', family: 4 }];
const ceremony = (
  resolver: WebhookResolver,
  post: PinnedPost = pinnedHttpsPost,
) =>
  runVerificationCeremony({
    url,
    resolver,
    post,
    subscriptionId: 'subscription',
    challengeToken: 'challenge',
    secret: 'test-secret',
    now: new Date(0),
  });

describe('pinned webhook absolute attempt budget', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    request = makeRequest();
    dnsImpl = async () => publicAnswer;
    jest.spyOn(admission, 'isWebhookFeatureAdmitted').mockReturnValue(true);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('verification trickle cannot reset the 5000ms bound', async () => {
    let settled = false;
    const pending = ceremony(dnsImpl).finally(() => {
      settled = true;
    });
    await jest.advanceTimersByTimeAsync(0);
    const res = response();
    respond(res);
    const chunks = jest.fn(() => res.emit('data', ' '));
    const interval = setInterval(chunks, 250);
    await jest.advanceTimersByTimeAsync(4999);
    expect(chunks).toHaveBeenCalledTimes(19);
    expect(settled).toBe(false);
    expect(request.destroy).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(settled).toBe(true);
    await expect(pending).resolves.toEqual({
      verified: false,
      reasonClass: 'timeout',
    });
    expect(request.destroy).toHaveBeenCalledTimes(1);
    clearInterval(interval);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('DNS consumes the same attempt budget instead of granting a fresh body budget', async () => {
    let complete: (value: typeof publicAnswer) => void = () => {
      throw new Error('not started');
    };
    let settled = false;
    const pending = ceremony(
      () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    ).finally(() => {
      settled = true;
    });
    await jest.advanceTimersByTimeAsync(4900);
    complete(publicAnswer);
    await jest.advanceTimersByTimeAsync(0);
    const res = response();
    respond(res);
    res.emit('data', ' ');
    await jest.advanceTimersByTimeAsync(100);
    expect(settled).toBe(true);
    await expect(pending).resolves.toEqual({
      verified: false,
      reasonClass: 'timeout',
    });
    expect(request.destroy).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('a status-only response closes the unconsumed body rather than draining an infinite stream', async () => {
    const pending = pinnedHttpsPost({
      url: new URL(url),
      vettedAddress: publicAnswer[0].address,
      family: 4,
      headers: {},
      body: '{}',
      timeoutMs: 5000,
    });
    respond(response());
    await expect(pending).resolves.toEqual({ kind: 'response', status: 200 });
    expect(request.destroy).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it.each(['worker', 'platform'])(
    '%s spends DNS time from its original budget and preserves an indeterminate dispatched timeout',
    async (mode) => {
      let complete: (value: typeof publicAnswer) => void = () => {
        throw new Error('not started');
      };
      dnsImpl = () =>
        new Promise((resolve) => {
          complete = resolve;
        });
      const prisma = makeWebhookPrisma();
      prisma.webhook_subscriptions.findFirst.mockResolvedValue({
        status: 'ACTIVE',
        url,
        verified_at: new Date(0),
      });
      prisma.webhook_outbox.findFirst.mockResolvedValue({
        id: 'event',
        event_type: 'attendance.marked',
        schema_version: '1',
        occurred_at: new Date(0),
        payload: {},
      });
      prisma.webhook_signing_keys.findMany.mockResolvedValue([
        { id: 'key', state: 'CURRENT', secret_encrypted: 'enc(test-secret)' },
      ]);
      const module = await Test.createTestingModule({
        providers: [
          WebhookProcessor,
          PlatformWebhookTestService,
          { provide: PrismaService, useValue: prisma },
          { provide: EncryptionService, useValue: fakeEncryption },
          { provide: PlatformSettingsJsonService, useValue: {} },
          {
            provide: 'WEBHOOK_RESOLVER',
            useValue: (host: string) => dnsImpl(host),
          },
          { provide: 'WEBHOOK_PINNED_POST', useValue: pinnedHttpsPost },
        ],
      }).compile();
      let settled = false;
      const pending = (
        mode === 'worker'
          ? module.get(WebhookProcessor).attempt(
              {
                id: 'delivery',
                tenant_id: 'tenant',
                organization_id: 'school',
                outbox_id: 'event',
                subscription_id: 'subscription',
                attempt: 1,
              },
              'worker',
            )
          : module.get(PlatformWebhookTestService)['probe'](
              {
                id: 'hook',
                name: 'hook',
                url,
                events: [],
                is_active: true,
                failure_count: 0,
                created_at: '',
              },
              'test-secret',
            )
      ).finally(() => {
        settled = true;
      });
      await jest.advanceTimersByTimeAsync(4900);
      complete(publicAnswer);
      await jest.advanceTimersByTimeAsync(0);
      expect(request.end).toHaveBeenCalledTimes(1);
      expect(settled).toBe(false);
      await jest.advanceTimersByTimeAsync(100);
      expect(settled).toBe(true);
      const result = await pending;
      expect(request.destroy).toHaveBeenCalledTimes(1);
      if (mode === 'worker') {
        expect(prisma.webhook_deliveries.updateMany).toHaveBeenCalledWith({
          where: {
            id: 'delivery',
            tenant_id: 'tenant',
            organization_id: 'school',
            lease_owner: 'worker',
          },
          data: expect.objectContaining({
            status: 'PENDING',
            indeterminate: true,
            last_status_class: 'timeout',
          }),
        });
      } else
        expect(result).toMatchObject({
          ok: false,
          indeterminate: true,
          latencyMs: 5000,
        });
      expect(jest.getTimerCount()).toBe(0);
      await module.close();
    },
  );

  it.each(['end', 'error', 'request-error', 'timeout'])(
    'clears its absolute timer on %s',
    async (event) => {
      const pending = pinnedHttpsPost({
        url: new URL(url),
        vettedAddress: publicAnswer[0].address,
        family: 4,
        headers: {},
        body: '{}',
        timeoutMs: 5000,
        captureBodyBytes: 256,
      });
      const res = response();
      respond(res);
      if (event === 'request-error')
        request.emit('error', new Error('connection failed'));
      else if (event === 'timeout') request.emit('timeout');
      else
        res.emit(
          event,
          event === 'error' ? new Error('body failed') : undefined,
        );
      await pending;
      expect(jest.getTimerCount()).toBe(0);
    },
  );

  it.each(['resolve', 'registration', 'ceremony', 'worker', 'platform'])(
    '%s bounds stalled DNS and never dispatches after a late answer',
    async (mode) => {
      let complete: (value: typeof publicAnswer) => void = () => {
        throw new Error('not started');
      };
      const resolver: WebhookResolver = () =>
        new Promise((resolve) => {
          complete = resolve;
        });
      dnsImpl = resolver;
      const post = jest.fn<ReturnType<PinnedPost>, Parameters<PinnedPost>>();
      const module = await Test.createTestingModule({
        providers: [
          PlatformWebhookTestService,
          { provide: PlatformSettingsJsonService, useValue: {} },
          { provide: PrismaService, useValue: {} },
          { provide: EncryptionService, useValue: {} },
        ],
      }).compile();
      let pending: Promise<unknown>;
      if (mode === 'resolve')
        pending = resolveAndVet(url, resolver, false, Date.now() + 5000);
      else if (mode === 'registration')
        pending = assertPublicDestination(url, resolver).catch(
          (error: unknown) => error,
        );
      else if (mode === 'ceremony') pending = ceremony(resolver, post);
      else if (mode === 'platform')
        pending = module.get(PlatformWebhookTestService)['probe'](
          {
            id: 'hook',
            name: 'hook',
            url,
            events: [],
            is_active: true,
            failure_count: 0,
            created_at: '',
          },
          'test-secret',
        );
      else {
        const workerModule = await Test.createTestingModule({
          providers: [
            WebhookProcessor,
            {
              provide: PrismaService,
              useValue: {
                webhook_subscriptions: {
                  findFirst: jest.fn().mockResolvedValue({
                    status: 'ACTIVE',
                    url,
                    verified_at: new Date(0),
                  }),
                },
                webhook_deliveries: {
                  updateMany: jest.fn().mockResolvedValue({ count: 1 }),
                },
              },
            },
            { provide: EncryptionService, useValue: {} },
            { provide: 'WEBHOOK_RESOLVER', useValue: resolver },
            { provide: 'WEBHOOK_PINNED_POST', useValue: post },
          ],
        }).compile();
        pending = workerModule.get(WebhookProcessor).attempt(
          {
            id: 'delivery',
            tenant_id: 'tenant',
            organization_id: 'school',
            outbox_id: 'event',
            subscription_id: 'subscription',
            attempt: 1,
          },
          'worker',
        );
      }
      let settled = false;
      const observed = pending.finally(() => {
        settled = true;
      });
      await jest.advanceTimersByTimeAsync(5000);
      expect(settled).toBe(true);
      await observed;
      complete(publicAnswer);
      await jest.advanceTimersByTimeAsync(0);
      expect(post).not.toHaveBeenCalled();
      expect(request.end).not.toHaveBeenCalled();
      expect(jest.getTimerCount()).toBe(0);
      await module.close();
    },
  );
});
