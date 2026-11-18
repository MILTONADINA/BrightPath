import type { AuditSearchService } from './audit-search.service';
import { AuditSearchSnapshotService, type BoundAuditSearchCaller } from './audit-search-snapshot.service';
import type { AuditIntegrityVerdictSource } from './audit-integrity-verdict.helper';
import { auditRow, inMemoryAuditPrisma } from './audit-search-fixture.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

const caller: BoundAuditSearchCaller = {
  principalId: 'admin-a',
  tenantId: 't-1',
  operator: false,
  organizationIds: ['org-a'],
};

describe('FR-003 a tampered retained event is detected and read and export deny without leakage', () => {
  const rows = Array.from({ length: 4 }, () => auditRow({ changes: { secret: 'TAMPERED-PAYLOAD' } }));
  const tampered = rows[1].id;
  const source: AuditIntegrityVerdictSource = {
    verify: (ids) => Promise.resolve({ status: 'VERIFIED', mutatedIds: ids.filter((id) => id === tampered) }),
  };

  function service() {
    const fake = inMemoryAuditPrisma(rows);
    const search = {
      resolveScope: () => Promise.resolve({ tenantId: 't-1', operator: false, schoolIds: ['school-a'] }),
    } as unknown as AuditSearchService;
    return { ...fake, service: new AuditSearchSnapshotService(fake.prisma, search, source) };
  }

  it('FR-003: the live read of a range containing the mutated event denies with AUDIT.INTEGRITY.TAMPERED', async () => {
    const { service: s, written } = service();
    const err = await s.page(caller, { limit: 100 }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(ErrorCode.AUDIT_INTEGRITY_TAMPERED);
    const text = JSON.stringify((err as DomainException).getResponse());
    expect(text).not.toContain(tampered);
    expect(text).not.toContain('TAMPERED-PAYLOAD');
    // Nothing was disclosed, so no "search returned rows" audit was written.
    expect(written).toHaveLength(0);
  });

  it('FR-003: the snapshot (export) path denies the same range', async () => {
    const { service: s } = service();
    const snap = await s.createSnapshot(caller, { intent_id: '66666666-6666-4666-8666-666666666666' });
    const err = await s.page(caller, { snapshot_id: snap.id, limit: 100 }).catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(ErrorCode.AUDIT_INTEGRITY_TAMPERED);
  });

  it('FR-003: a range without the mutated event is served and reports VERIFIED', async () => {
    const { service: s } = service();
    const page = await s.page(caller, { limit: 1 });
    expect(page.data[0].id).not.toBe(tampered);
    expect(page.meta.integrity).toBe('VERIFIED');
  });
});
