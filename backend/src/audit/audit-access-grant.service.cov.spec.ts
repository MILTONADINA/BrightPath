import { ErrorCode } from '../common/errors/error-codes';
import {
  AUDIT_GRANT_MAX_MINUTES,
  AuditAccessGrantService,
} from './audit-access-grant.service';
import { writeAuditDisclosureReceipt } from './audit-disclosure.helper';

jest.mock('./audit-disclosure.helper', () => ({
  writeAuditDisclosureReceipt: jest.fn(),
}));

const T = 'tenant-1';
const REQ = 'requester';
const GRANTEE = 'grantee';
const APPROVER = 'approver';
const actor = (userId: string) => ({ userId, correlationId: 'corr' });
const HOUR = 3_600_000;
const grant = (o: object = {}): any => ({
  id: 'g-1',
  tenant_id: T,
  grantee_id: GRANTEE,
  requester_id: REQ,
  purpose: 'support',
  purpose_reference: 'TICKET-1',
  requested_at: new Date(Date.now() - 1000),
  approved_at: null,
  expires_at: new Date(Date.now() + HOUR),
  revoked_at: null,
  ...o,
});

function build() {
  const g = { findFirst: jest.fn(), create: jest.fn(), updateMany: jest.fn() };
  const prisma: any = { audit_exceptional_grants: g };
  prisma.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prisma));
  return { g, prisma, svc: new AuditAccessGrantService(prisma) };
}
beforeEach(() => jest.clearAllMocks());

describe('AuditAccessGrantService.request', () => {
  const dto: any = {
    tenant_id: T,
    intent_id: 'i-1',
    grantee_id: GRANTEE,
    purpose: 'support',
    purpose_reference: 'TICKET-1',
    duration_minutes: 500,
  };

  it('creates a grant capped at the maximum duration and writes a receipt in the same transaction', async () => {
    const { g, svc, prisma } = build();
    g.findFirst.mockResolvedValue(null);
    g.create.mockImplementation(async ({ data }: any) =>
      grant({ ...data, id: 'g-9' }),
    );
    const out = await svc.request(actor(REQ), dto);
    const data = g.create.mock.calls[0][0].data;
    expect(data.expires_at.getTime() - data.requested_at.getTime()).toBe(
      AUDIT_GRANT_MAX_MINUTES * 60_000,
    );
    expect(data).toMatchObject({
      tenant_id: T,
      requester_id: REQ,
      grantee_id: GRANTEE,
    });
    expect(out).toMatchObject({
      id: 'g-9',
      status: 'PENDING_APPROVAL',
      approved_at: null,
    });
    expect(g.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: T, intent_id: 'i-1' },
    });
    expect(writeAuditDisclosureReceipt).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        kind: 'GRANT_REQUESTED',
        grantId: 'g-9',
        support: true,
        correlationId: 'corr',
      }),
    );
  });

  it('honours a shorter requested duration', async () => {
    const { g, svc } = build();
    g.findFirst.mockResolvedValue(null);
    g.create.mockImplementation(async ({ data }: any) => grant(data));
    await svc.request(actor(REQ), { ...dto, duration_minutes: 10 });
    const data = g.create.mock.calls[0][0].data;
    expect(data.expires_at.getTime() - data.requested_at.getTime()).toBe(
      10 * 60_000,
    );
  });

  it('replays the same request without a second grant', async () => {
    const { g, svc } = build();
    g.findFirst.mockResolvedValue(grant());
    expect((await svc.request(actor(REQ), dto)).id).toBe('g-1');
    expect(g.create).not.toHaveBeenCalled();
  });

  it.each([
    ['another requester', actor('someone')],
    ['another purpose', actor(REQ), { purpose: 'other' }],
    ['another grantee', actor(REQ), { grantee_id: 'x' }],
    ['another reference', actor(REQ), { purpose_reference: 'TICKET-2' }],
  ])('refuses an intent reused by %s', async (_n, a, patch = {}) => {
    const { g, svc } = build();
    g.findFirst.mockResolvedValue(grant());
    await expect(
      svc.request(a as any, { ...dto, ...patch }),
    ).rejects.toMatchObject({
      code: ErrorCode.AUDIT_INTENT_CONFLICT,
    });
  });
});

describe('AuditAccessGrantService.approve', () => {
  const dto: any = { tenant_id: T };

  it('404s a grant outside the tenant', async () => {
    const { g, svc } = build();
    g.findFirst.mockResolvedValue(null);
    await expect(
      svc.approve(actor(APPROVER), 'g-1', dto),
    ).rejects.toMatchObject({ code: ErrorCode.AUDIT_GRANT_NOT_FOUND });
    expect(g.findFirst).toHaveBeenCalledWith({
      where: { id: 'g-1', tenant_id: T },
    });
  });

  it('returns an already approved grant idempotently', async () => {
    const { g, svc } = build();
    g.findFirst.mockResolvedValue(grant({ approved_at: new Date() }));
    expect((await svc.approve(actor(APPROVER), 'g-1', dto)).status).toBe(
      'ACTIVE',
    );
    expect(g.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    ['the requester', actor(REQ), {}],
    ['the grantee', actor(GRANTEE), {}],
    ['a revoked grant', actor(APPROVER), { revoked_at: new Date() }],
    [
      'an expired grant',
      actor(APPROVER),
      { expires_at: new Date(Date.now() - 1000) },
    ],
  ])('refuses approval by/of %s', async (_n, a, patch) => {
    const { g, svc } = build();
    g.findFirst.mockResolvedValue(grant(patch));
    await expect(svc.approve(a as any, 'g-1', dto)).rejects.toMatchObject({
      code: ErrorCode.AUDIT_GRANT_INVALID,
    });
    expect(g.updateMany).not.toHaveBeenCalled();
  });

  it('approves with a tenant-scoped conditional update and writes a receipt', async () => {
    const { g, svc, prisma } = build();
    g.findFirst
      .mockResolvedValueOnce(grant())
      .mockResolvedValueOnce(
        grant({ approved_at: new Date(), approver_id: APPROVER }),
      );
    g.updateMany.mockResolvedValue({ count: 1 });
    const out = await svc.approve(actor(APPROVER), 'g-1', dto);
    expect(out.status).toBe('ACTIVE');
    expect(g.updateMany).toHaveBeenCalledWith({
      where: { id: 'g-1', tenant_id: T, approved_at: null, revoked_at: null },
      data: { approver_id: APPROVER, approved_at: expect.any(Date) },
    });
    expect(writeAuditDisclosureReceipt).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        kind: 'GRANT_APPROVED',
        grantId: 'g-1',
        actorId: APPROVER,
      }),
    );
  });

  it('falls back to the pre-update row when the re-read finds nothing', async () => {
    const { g, svc } = build();
    g.findFirst.mockResolvedValueOnce(grant()).mockResolvedValueOnce(null);
    g.updateMany.mockResolvedValue({ count: 1 });
    expect((await svc.approve(actor(APPROVER), 'g-1', dto)).status).toBe(
      'PENDING_APPROVAL',
    );
  });

  it('refuses when a concurrent request already changed the grant', async () => {
    const { g, svc } = build();
    g.findFirst.mockResolvedValue(grant());
    g.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      svc.approve(actor(APPROVER), 'g-1', dto),
    ).rejects.toMatchObject({ code: ErrorCode.AUDIT_GRANT_INVALID });
    expect(writeAuditDisclosureReceipt).not.toHaveBeenCalled();
  });
});

describe('AuditAccessGrantService.revoke', () => {
  it('404s an unknown grant', async () => {
    const { g, svc } = build();
    g.findFirst.mockResolvedValue(null);
    await expect(svc.revoke(actor(APPROVER), 'g-1', T)).rejects.toMatchObject({
      code: ErrorCode.AUDIT_GRANT_NOT_FOUND,
    });
  });

  it('is idempotent for an already revoked grant', async () => {
    const { g, svc } = build();
    g.findFirst.mockResolvedValue(grant({ revoked_at: new Date() }));
    expect((await svc.revoke(actor(APPROVER), 'g-1', T)).status).toBe(
      'REVOKED',
    );
    expect(g.updateMany).not.toHaveBeenCalled();
  });

  it('revokes inside the tenant, records the revoker and a receipt', async () => {
    const { g, svc, prisma } = build();
    g.findFirst.mockResolvedValue(grant({ approved_at: new Date() }));
    g.updateMany.mockResolvedValue({ count: 1 });
    const out = await svc.revoke(actor(APPROVER), 'g-1', T);
    expect(out.status).toBe('REVOKED');
    expect(g.updateMany).toHaveBeenCalledWith({
      where: { id: 'g-1', tenant_id: T, revoked_at: null },
      data: { revoked_at: expect.any(Date), revoked_by: APPROVER },
    });
    expect(writeAuditDisclosureReceipt).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ kind: 'GRANT_REVOKED' }),
    );
  });
});

describe('grant status view', () => {
  it('reports EXPIRED for a lapsed unrevoked grant', async () => {
    const { g, svc } = build();
    g.findFirst.mockResolvedValue(
      grant({
        expires_at: new Date(Date.now() - 1000),
        approved_at: new Date(),
      }),
    );
    const out = await svc.request(actor(REQ), {
      tenant_id: T,
      intent_id: 'i',
      grantee_id: GRANTEE,
      purpose: 'support',
      purpose_reference: 'TICKET-1',
      duration_minutes: 5,
    } as any);
    expect(out.status).toBe('EXPIRED');
  });
});
