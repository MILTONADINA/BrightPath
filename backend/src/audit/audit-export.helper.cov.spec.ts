import { ErrorCode } from '../common/errors/error-codes';
import {
  assertAuditExportScope,
  auditCheckpointOrUnavailable,
  auditExportNotFound,
  cohortScopeFor,
  exportRequestDigestFor,
  loadScopedSnapshot,
  snapshotView,
  type AuditExportActor,
} from './audit-export.helper';

const actor = (over: Partial<AuditExportActor> = {}): AuditExportActor => ({
  tenantId: 't1',
  userId: 'u1',
  support: false,
  grantId: null,
  organizationScope: { tenantWide: false, organizationIds: ['org-a'] },
  correlationId: null,
  ...over,
});
const codeOf = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return null;
};

describe('audit export helper scope', () => {
  it('auditExportNotFound is an identity-opaque 404 code', () => {
    expect(auditExportNotFound().code).toBe(ErrorCode.AUDIT_EXPORT_NOT_FOUND);
  });

  it('a tenant export needs tenant-wide authority; a null organization is never a wildcard', () => {
    expect(codeOf(() => assertAuditExportScope(actor(), null))).toBe(
      ErrorCode.AUDIT_EXPORT_NOT_FOUND,
    );
    expect(
      assertAuditExportScope(
        actor({ organizationScope: { tenantWide: true, organizationIds: [] } }),
        null,
      ),
    ).toBeUndefined();
  });

  it('a school export needs authority in that exact leaf school', () => {
    expect(assertAuditExportScope(actor(), 'org-a')).toBeUndefined();
    expect(codeOf(() => assertAuditExportScope(actor(), 'org-b'))).toBe(
      ErrorCode.AUDIT_EXPORT_NOT_FOUND,
    );
  });

  it('loadScopedSnapshot reads by tenant, 404s on a miss and on an out-of-scope snapshot', async () => {
    const findFirst = jest.fn();
    const prisma = { audit_export_snapshots: { findFirst } } as never;
    findFirst.mockResolvedValueOnce(null);
    await expect(
      loadScopedSnapshot(prisma, actor(), 's1'),
    ).rejects.toMatchObject({
      code: ErrorCode.AUDIT_EXPORT_NOT_FOUND,
    });
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 's1', tenant_id: 't1' },
    });
    findFirst.mockResolvedValueOnce({ id: 's1', organization_id: 'org-b' });
    await expect(
      loadScopedSnapshot(prisma, actor(), 's1'),
    ).rejects.toMatchObject({
      code: ErrorCode.AUDIT_EXPORT_NOT_FOUND,
    });
    const snap = { id: 's1', organization_id: 'org-a' };
    findFirst.mockResolvedValueOnce(snap);
    await expect(loadScopedSnapshot(prisma, actor(), 's1')).resolves.toBe(snap);
  });
});

describe('cohortScopeFor', () => {
  const ws = new Date('2026-01-01T00:00:00Z');
  const we = new Date('2026-02-01T00:00:00Z');

  it('resolves a school leaf to its schools.id scoped by tenant', async () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'sch-9' });
    const out = await cohortScopeFor(
      { schools: { findFirst } } as never,
      't1',
      {
        organization_id: 'org-a',
        window_start: ws,
        window_end: we,
      },
    );
    expect(findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't1', organization_id: 'org-a' },
      select: { id: true },
    });
    expect(out).toEqual({
      tenantId: 't1',
      schoolScoped: true,
      schoolId: 'sch-9',
      windowStart: ws,
      windowEnd: we,
    });
  });

  it('never widens an unresolvable school, and a tenant export skips the lookup', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = { schools: { findFirst } } as never;
    expect(
      await cohortScopeFor(prisma, 't1', {
        organization_id: 'org-a',
        window_start: ws,
        window_end: we,
      }),
    ).toMatchObject({ schoolScoped: true, schoolId: null });
    findFirst.mockClear();
    expect(
      await cohortScopeFor(prisma, 't1', {
        organization_id: null,
        window_start: ws,
        window_end: we,
      }),
    ).toMatchObject({ schoolScoped: false, schoolId: null });
    expect(findFirst).not.toHaveBeenCalled();
  });
});

describe('exportRequestDigestFor / checkpoint / view', () => {
  const dto = {
    purpose: 'AUDIT',
    purpose_reference: 'r',
    recipient: 'x',
    destination: 'y',
  } as never;
  const ws = new Date('2026-01-01T00:00:00Z');
  const we = new Date('2026-02-01T00:00:00Z');

  it('is stable for the same request and varies by actor and organization', () => {
    const a = exportRequestDigestFor(actor(), dto, ws, we);
    expect(a).toBe(exportRequestDigestFor(actor(), dto, ws, we));
    expect(a).not.toBe(
      exportRequestDigestFor(actor({ userId: 'u2' }), dto, ws, we),
    );
    expect(a).not.toBe(
      exportRequestDigestFor(
        actor(),
        { ...dto, organization_id: 'org-a' },
        ws,
        we,
      ),
    );
  });

  it('auditCheckpointOrUnavailable returns the checkpoint and refuses a null or throwing writer', async () => {
    const cp = { sequence: 1 } as never;
    await expect(
      auditCheckpointOrUnavailable(() => Promise.resolve(cp)),
    ).resolves.toBe(cp);
    for (const w of [
      () => Promise.resolve(null),
      () => Promise.reject(new Error('mirror down')),
    ]) {
      await expect(auditCheckpointOrUnavailable(w)).rejects.toMatchObject({
        code: ErrorCode.AUDIT_CHECKPOINT_UNAVAILABLE,
      });
    }
  });

  it('snapshotView reports READY or EXPIRED and never includes facts', () => {
    const row = {
      id: 's',
      purpose: 'P',
      scope_kind: 'TENANT',
      organization_id: null,
      window_start: ws,
      window_end: we,
      upper_sequence: BigInt(9),
      declared_total: BigInt(4),
      completeness: 'COMPLETE',
      policy_version: 'v1',
      manifest: { m: 1 },
      manifest_digest: 'dg',
      expires_at: new Date(Date.now() + 60_000),
      created_at: ws,
    };
    const ready = snapshotView(row);
    expect(ready).toMatchObject({
      status: 'READY',
      upper_sequence: 9,
      declared_total: 4,
      manifest: { m: 1 },
    });
    expect(ready.window_start).toBe(ws.toISOString());
    expect(
      snapshotView({ ...row, expires_at: new Date(Date.now() - 1) }).status,
    ).toBe('EXPIRED');
  });
});
