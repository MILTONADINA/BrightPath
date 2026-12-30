import { ForbiddenException } from '@nestjs/common';
import { assertProviderDataExchangeCapability } from '../common/capabilities/provider-data-exchange.capabilities';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { ProviderDataExchangeListService } from './provider-data-exchange-list.service';

jest.mock('../common/capabilities/provider-data-exchange.capabilities', () => ({
  ...jest.requireActual(
    '../common/capabilities/provider-data-exchange.capabilities',
  ),
  assertProviderDataExchangeCapability: jest.fn(),
}));
jest.mock('../common/organization-tenant-guard', () => ({
  resolveActorCapabilityOrganizationId: jest.fn(),
}));

const T = 'tenant-1';
const S = 'school-1';
const at = (n: number) => new Date(Date.UTC(2026, 0, n));

function build() {
  const prisma: any = {
    external_recipients: { findMany: jest.fn() },
    exchange_submissions: { findMany: jest.fn() },
    export_snapshots: { findMany: jest.fn() },
  };
  return { prisma, svc: new ProviderDataExchangeListService(prisma) };
}

describe('ProviderDataExchangeListService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (assertProviderDataExchangeCapability as jest.Mock).mockReset();
    (resolveActorCapabilityOrganizationId as jest.Mock).mockResolvedValue(S);
  });

  it('requires the capability before resolving the school and reading anything', async () => {
    (assertProviderDataExchangeCapability as jest.Mock).mockImplementation(
      () => {
        throw new ForbiddenException();
      },
    );
    const { svc, prisma } = build();
    await expect(svc.recipients('a', T, ['r'], {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(assertProviderDataExchangeCapability).toHaveBeenCalledWith(
      ['r'],
      'exchange.recipient.manage',
    );
    expect(resolveActorCapabilityOrganizationId).not.toHaveBeenCalled();
    expect(prisma.external_recipients.findMany).not.toHaveBeenCalled();
  });

  it('lists recipients under tenant and school with a bounded default page, and no address hash', async () => {
    const { svc, prisma } = build();
    prisma.external_recipients.findMany.mockResolvedValue([
      {
        id: 'r1',
        display_name: 'D',
        channel: 'email',
        address_hash: 'HASH',
        purposes: ['p'],
        verification_state: 'pending',
        verified_at: null,
        expires_at: null,
        created_at: at(3),
      },
    ]);
    const res = await svc.recipients('actor', T, ['r'], {});
    const arg = prisma.external_recipients.findMany.mock.calls[0][0];
    expect(arg.where).toEqual({ tenant_id: T, organization_id: S });
    expect(arg.take).toBe(26);
    expect(arg.orderBy).toEqual([{ created_at: 'desc' }, { id: 'desc' }]);
    expect(res.next_cursor).toBeNull();
    expect(JSON.stringify(res)).not.toContain('HASH');
    expect(resolveActorCapabilityOrganizationId).toHaveBeenCalledWith(
      prisma,
      T,
      'actor',
      ['r'],
    );
  });

  it('caps the page size at 100 and emits a keyset cursor when more rows exist', async () => {
    const { svc, prisma } = build();
    const rows = [3, 2, 1].map((n) => ({
      id: `id${n}`,
      connection: 'c',
      requested_version: '1',
      purpose: 'p',
      status: 's',
      refusal_code: null,
      record_count: 1,
      accepted_count: 1,
      is_partial: false,
      corrects_submission_id: null,
      created_at: at(n),
    }));
    prisma.exchange_submissions.findMany.mockResolvedValue(rows);
    const res = await svc.submissions('a', T, ['r'], { limit: 2 });
    expect(assertProviderDataExchangeCapability).toHaveBeenCalledWith(
      ['r'],
      'exchange.submission.read',
    );
    expect(res.items.map((i) => i.id)).toEqual(['id3', 'id2']);
    expect(res.items[0]).toMatchObject({
      schema_version: '1',
      created_at: at(3).toISOString(),
    });
    expect(res.next_cursor).toBe(`${at(2).toISOString()}~id2`);
    await svc.submissions('a', T, ['r'], { limit: 5000 });
    expect(prisma.exchange_submissions.findMany.mock.calls[1][0].take).toBe(
      101,
    );
  });

  it('turns a cursor into a keyset predicate that stays inside the school', async () => {
    const { svc, prisma } = build();
    prisma.export_snapshots.findMany.mockResolvedValue([]);
    const res = await svc.exportSnapshots('a', T, ['r'], {
      cursor: `${at(2).toISOString()}~id2`,
    });
    expect(assertProviderDataExchangeCapability).toHaveBeenCalledWith(
      ['r'],
      'export.generate',
    );
    expect(prisma.export_snapshots.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      organization_id: S,
      OR: [
        { created_at: { lt: at(2) } },
        { created_at: at(2), id: { lt: 'id2' } },
      ],
    });
    expect(res).toEqual({ items: [], next_cursor: null });
  });
});
