import { Prisma } from '@prisma/client';
import { TertiaryFeaturePhoneService } from './tertiary-feature-phone.service';
import type {
  FeaturePhoneProviderAdapter,
  FeaturePhoneProviderVerdict,
} from './tertiary-feature-phone.adapter';
import {
  asPrisma,
  prismaMock,
  SCHOOL,
  TENANT,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const dto = Buffer.from(
  JSON.stringify({
    channel: 'SMS' as const,
    replay_key: 'msg-1',
    msisdn_token: 'tok-1',
    code: 'AB12',
  }),
);

const sandbox = (
  overrides: Partial<FeaturePhoneProviderVerdict> = {},
): FeaturePhoneProviderAdapter => ({
  provider: 'sandbox',
  authenticate: jest.fn().mockResolvedValue(true),
  verify: jest.fn().mockResolvedValue({
    authenticated: true,
    tenantId: TENANT,
    organizationId: SCHOOL,
    providerAccountRef: 'acct-1',
    accountBound: true,
    costAuthorityCurrent: true,
    identityBindingRef: 'binding-1',
    simSwapDetected: false,
    disclosureCurrent: true,
    ...overrides,
  }),
});

describe('FR-009 / US-86.8 SMS and USSD check-in are distinct from native roster capture', () => {
  let prisma: PrismaMock;

  beforeEach(() => {
    prisma = prismaMock();
    prisma.feature_phone_checkins.create.mockResolvedValue({ id: 'checkin-1' });
  });

  it('FR-009 with no registered provider adapter the operation is disabled', async () => {
    const service = new TertiaryFeaturePhoneService(asPrisma(prisma), []);
    await expect(service.receive('sandbox', {}, dto)).rejects.toMatchObject({
      response: { code: 'AUTH.MACHINE.REFUSED' },
    });
    expect(prisma.feature_phone_checkins.create).not.toHaveBeenCalled();
  });

  it('US-86.8 a valid code under a swapped SIM creates no presence and is recorded as denied', async () => {
    const service = new TertiaryFeaturePhoneService(asPrisma(prisma), [
      sandbox({ simSwapDetected: true }),
    ]);
    await expect(service.receive('sandbox', {}, dto)).resolves.toEqual({
      admitted: false,
      creates_presence: false,
    });
    expect(prisma.feature_phone_checkins.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          outcome: 'DENIED',
          denial_code: 'sim_swap',
        }),
      }),
    );
  });

  it('US-86.8 even an admitted message is evidence only and writes no attendance mark', async () => {
    const service = new TertiaryFeaturePhoneService(asPrisma(prisma), [
      sandbox(),
    ]);
    await expect(service.receive('sandbox', {}, dto)).resolves.toEqual({
      admitted: true,
      creates_presence: false,
    });
    expect(prisma.feature_phone_checkins.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          outcome: 'EVIDENCE_ONLY',
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
      }),
    );
  });

  it('FR-009 a replayed provider message has no second effect', async () => {
    prisma.feature_phone_checkins.findFirst.mockResolvedValue({
      id: 'checkin-1',
    });
    const service = new TertiaryFeaturePhoneService(asPrisma(prisma), [
      sandbox(),
    ]);
    await expect(service.receive('sandbox', {}, dto)).resolves.toEqual({
      admitted: false,
      creates_presence: false,
    });
    expect(prisma.feature_phone_checkins.create).not.toHaveBeenCalled();
  });

  it('replays a concurrent duplicate of the same provider message', async () => {
    prisma.feature_phone_checkins.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const service = new TertiaryFeaturePhoneService(asPrisma(prisma), [
      sandbox(),
    ]);
    await expect(service.receive('sandbox', {}, dto)).resolves.toEqual({
      admitted: false,
      creates_presence: false,
    });
  });

  it('rethrows a check-in write that is not a unique violation', async () => {
    prisma.feature_phone_checkins.create.mockRejectedValue(
      new Error('db down'),
    );
    const service = new TertiaryFeaturePhoneService(asPrisma(prisma), [
      sandbox(),
    ]);
    await expect(service.receive('sandbox', {}, dto)).rejects.toThrow(
      'db down',
    );
  });

  it('FR-009 an unauthenticated webhook is the disabled response (no existence leak)', async () => {
    const service = new TertiaryFeaturePhoneService(asPrisma(prisma), [
      sandbox({ authenticated: false }),
    ]);
    await expect(service.receive('sandbox', {}, dto)).rejects.toMatchObject({
      response: { code: 'AUTH.MACHINE.REFUSED' },
    });
  });
});
