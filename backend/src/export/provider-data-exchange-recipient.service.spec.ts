import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { assertProviderDataExchangeCapability } from '../common/capabilities/provider-data-exchange.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import {
  ProviderDataExchangeRecipientService,
  RECIPIENT_VERIFICATION_DAILY_LIMIT,
  toRecipientView,
} from './provider-data-exchange-recipient.service';
import {
  recipientAddressHash,
  writeExchangeAudit,
} from './provider-data-exchange.helper';

jest.mock('../common/capabilities/provider-data-exchange.capabilities', () => ({
  ...jest.requireActual(
    '../common/capabilities/provider-data-exchange.capabilities',
  ),
  assertProviderDataExchangeCapability: jest.fn(),
}));
jest.mock('../common/organization-tenant-guard', () => ({
  resolveActorCapabilityOrganizationId: jest.fn(),
}));
jest.mock('./provider-data-exchange.helper', () => ({
  ...jest.requireActual('./provider-data-exchange.helper'),
  writeExchangeAudit: jest.fn(),
}));

const T = 'tenant-1';
const S = 'school-1';
const dto = {
  intent_id: 'intent-1',
  display_name: '  Ministry  ',
  channel: 'email',
  address: ' Ops@Example.org ',
  purposes: ['b', 'a'],
};
const created = new Date('2026-01-02T00:00:00Z');
const stored = () => ({
  id: 'rec-1',
  display_name: 'Ministry',
  channel: 'email',
  address_hash: recipientAddressHash(dto.address),
  purposes: ['a', 'b'],
  verification_state: 'pending',
  verified_at: null,
  expires_at: null,
  created_at: created,
});

function build() {
  const prisma: any = {
    external_recipients: {
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    },
  };
  prisma.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prisma));
  return { prisma, svc: new ProviderDataExchangeRecipientService(prisma) };
}
const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

describe('toRecipientView', () => {
  it('serialises dates and never exposes the address hash', () => {
    const view = toRecipientView({
      ...stored(),
      verified_at: created,
      expires_at: created,
    });
    expect(view).toMatchObject({
      verified_at: created.toISOString(),
      expires_at: created.toISOString(),
    });
    expect(view).not.toHaveProperty('address_hash');
    expect(toRecipientView(stored())).toMatchObject({
      verified_at: null,
      expires_at: null,
    });
  });
});

describe('ProviderDataExchangeRecipientService.register', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (resolveActorCapabilityOrganizationId as jest.Mock).mockResolvedValue(S);
  });

  it('registers a pending recipient scoped to tenant and school and audits it', async () => {
    const { svc, prisma } = build();
    prisma.external_recipients.findFirst.mockResolvedValue(null);
    prisma.external_recipients.count.mockResolvedValue(0);
    prisma.external_recipients.create.mockResolvedValue(stored());
    const view = await svc.register('actor', T, ['r'], dto as never);
    expect(assertProviderDataExchangeCapability).toHaveBeenCalledWith(
      ['r'],
      'exchange.recipient.manage',
    );
    expect(prisma.external_recipients.findFirst.mock.calls[0][0].where).toEqual(
      {
        tenant_id: T,
        organization_id: S,
        intent_id: 'intent-1',
      },
    );
    expect(
      prisma.external_recipients.count.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: T, organization_id: S });
    expect(
      prisma.external_recipients.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      organization_id: S,
      display_name: 'Ministry',
      address_hash: recipientAddressHash(dto.address),
      created_by: 'actor',
    });
    expect(view).toMatchObject({ id: 'rec-1', verification_state: 'pending' });
    expect(writeExchangeAudit).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        tenantId: T,
        organizationId: S,
        actorId: 'actor',
        action: 'exchange.recipient.registered',
        resourceId: 'rec-1',
        facts: { channel: 'email', purpose_count: 2 },
      }),
    );
  });

  it('replays an identical intent without creating or counting', async () => {
    const { svc, prisma } = build();
    prisma.external_recipients.findFirst.mockResolvedValue(stored());
    const view = await svc.register('actor', T, ['r'], dto as never);
    expect(view.id).toBe('rec-1');
    expect(prisma.external_recipients.create).not.toHaveBeenCalled();
    expect(prisma.external_recipients.count).not.toHaveBeenCalled();
  });

  it('refuses an intent id reused with different content', async () => {
    const { svc, prisma } = build();
    prisma.external_recipients.findFirst.mockResolvedValue({
      ...stored(),
      display_name: 'Other',
    });
    await expect(
      svc.register('actor', T, ['r'], dto as never),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.external_recipients.create).not.toHaveBeenCalled();
  });

  it('refuses past the daily verification limit', async () => {
    const { svc, prisma } = build();
    prisma.external_recipients.findFirst.mockResolvedValue(null);
    prisma.external_recipients.count.mockResolvedValue(
      RECIPIENT_VERIFICATION_DAILY_LIMIT,
    );
    await expect(
      svc.register('actor', T, ['r'], dto as never),
    ).rejects.toMatchObject({
      code: ErrorCode.EXCHANGE_RECIPIENT_VERIFICATION_LIMIT,
    });
    expect(prisma.external_recipients.create).not.toHaveBeenCalled();
  });

  it('returns the winner when a concurrent identical request wins the unique race', async () => {
    const { svc, prisma } = build();
    prisma.external_recipients.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored());
    prisma.external_recipients.count.mockResolvedValue(0);
    prisma.external_recipients.create.mockRejectedValue(p2002());
    await expect(
      svc.register('actor', T, ['r'], dto as never),
    ).resolves.toMatchObject({ id: 'rec-1' });
  });

  it('refuses a second record for the same address under another intent', async () => {
    const { svc, prisma } = build();
    prisma.external_recipients.findFirst.mockResolvedValue(null);
    prisma.external_recipients.count.mockResolvedValue(0);
    prisma.external_recipients.create.mockRejectedValue(p2002());
    await expect(
      svc.register('actor', T, ['r'], dto as never),
    ).rejects.toMatchObject({
      code: ErrorCode.EXCHANGE_RECIPIENT_ALREADY_REGISTERED,
    });
  });

  it('rethrows non-unique database failures', async () => {
    const { svc, prisma } = build();
    prisma.external_recipients.findFirst.mockResolvedValue(null);
    prisma.external_recipients.count.mockResolvedValue(0);
    prisma.external_recipients.create.mockRejectedValue(new Error('db down'));
    await expect(svc.register('actor', T, ['r'], dto as never)).rejects.toThrow(
      'db down',
    );
  });
});
