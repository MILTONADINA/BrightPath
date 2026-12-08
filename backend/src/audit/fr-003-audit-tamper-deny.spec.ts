import { Test } from '@nestjs/testing';
import type { AuditSearchScope } from './audit-search.service';
import { AuditSearchService } from './audit-search.service';
import {
  AuditSearchSnapshotService,
  type BoundAuditSearchCaller,
} from './audit-search-snapshot.service';
import type { AuditIntegrityVerdictSource } from './audit-integrity-verdict.helper';
import {
  AUDIT_INTEGRITY_VERDICT_SOURCE,
  UnverifiedAuditIntegritySource,
} from './audit-integrity-verdict.helper';
import { auditRow, inMemoryAuditPrisma } from './audit-search-fixture.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertCrossTenantReadAllowed,
  guardExportChunk,
} from '../principal/support-elevation-policy.helper';
import {
  ATTEMPT,
  COMPLETE_ELEVATION,
  NOW,
} from '../principal/support-elevation-fixture.helper';

const caller: BoundAuditSearchCaller = {
  principalId: 'admin-a',
  tenantId: 't-1',
  operator: false,
  organizationIds: ['org-a'],
};

describe('FR-003 a tampered retained event is detected and read and export deny without leakage', () => {
  const savedRoot = process.env.ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'audit-integrity-test-root-0123456789abcdef';
    resetPurposeKeysForTest();
  });
  afterAll(() => {
    if (savedRoot === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = savedRoot;
    resetPurposeKeysForTest();
  });
  const rows = Array.from({ length: 4 }, () =>
    auditRow({ changes: { secret: 'TAMPERED-PAYLOAD' } }),
  );
  const tampered = rows[1].id;
  const source: AuditIntegrityVerdictSource = {
    verify: (ids) =>
      Promise.resolve({
        status: 'VERIFIED',
        mutatedIds: ids.filter((id) => id === tampered),
      }),
  };

  function service() {
    const fake = inMemoryAuditPrisma(rows);
    const search = {
      resolveScope: () =>
        Promise.resolve({
          tenantId: 't-1',
          operator: false,
          schoolIds: ['school-a'],
        }),
    } as unknown as AuditSearchService;
    return {
      ...fake,
      service: new AuditSearchSnapshotService(fake.prisma, search, source),
    };
  }

  it('BP-AUDIT-SEARCH-001 FR-003: the live read of a range containing the mutated event denies with AUDIT.INTEGRITY.TAMPERED', async () => {
    const { service: s, written } = service();
    const err = await s.page(caller, { limit: 100 }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(
      ErrorCode.AUDIT_INTEGRITY_TAMPERED,
    );
    const text = JSON.stringify((err as DomainException).getResponse());
    expect(text).not.toContain(tampered);
    expect(text).not.toContain('TAMPERED-PAYLOAD');
    // Nothing was disclosed, so no "search returned rows" audit was written.
    expect(written).toHaveLength(0);
  });

  it('BP-AUDIT-SEARCH-001 FR-003: the snapshot (export) path denies the same range', async () => {
    const { service: s } = service();
    const snap = await s.createSnapshot(caller, {
      intent_id: '66666666-6666-4666-8666-666666666666',
    });
    const err = await s
      .page(caller, { snapshot_id: snap.id, limit: 100 })
      .catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.AUDIT_INTEGRITY_TAMPERED,
    );
  });

  it('BP-AUDIT-SEARCH-001 FR-003: a range without the mutated event is served and reports VERIFIED', async () => {
    const { service: s } = service();
    const page = await s.page(caller, { limit: 1 });
    expect(page.data[0].id).not.toBe(tampered);
    expect(page.meta.integrity).toBe('VERIFIED');
  });

  it('BP-AUDIT-SEARCH-001 a support actor without purpose, scope or an unexpired elevation reads no cross-tenant school fact, and a mutated event denies the read and the export', async () => {
    const support: BoundAuditSearchCaller = {
      principalId: 'operator-1',
      tenantId: null,
      operator: true,
      organizationIds: [],
    };
    const operatorScope: AuditSearchScope = {
      tenantId: null,
      operator: true,
      schoolIds: [],
    };
    const content = auditRow({
      tenant_id: 'tenant-b',
      school_id: 'school-b',
      resource_type: 'students',
      changes: { secret: 'PAYLOAD-SENSITIVE' },
    });
    const controlPlane = auditRow({
      tenant_id: 'tenant-b',
      school_id: null,
      resource_type: 'Tenant',
      changes: { secret: 'PAYLOAD-SENSITIVE' },
    });
    const build = async (integrity: AuditIntegrityVerdictSource) => {
      const fake = inMemoryAuditPrisma([content, controlPlane]);
      const module = await Test.createTestingModule({
        providers: [
          AuditSearchSnapshotService,
          { provide: PrismaService, useValue: fake.prisma },
          {
            provide: AuditSearchService,
            useValue: { resolveScope: () => Promise.resolve(operatorScope) },
          },
          { provide: AUDIT_INTEGRITY_VERDICT_SOURCE, useValue: integrity },
        ],
      }).compile();
      return module.get(AuditSearchSnapshotService);
    };
    const search = await build(new UnverifiedAuditIntegritySource());

    // No elevation: the support principal's search is the closed control-plane
    // class, so a school-content fact of another tenant is never returned.
    const contentSearch = await search.page(support, {
      limit: 100,
      entity_type: 'students',
    });
    expect(contentSearch.data).toEqual([]);
    expect(JSON.stringify(contentSearch)).not.toContain('PAYLOAD-SENSITIVE');
    expect(JSON.stringify(contentSearch)).not.toContain(content.id);
    expect(JSON.stringify(contentSearch)).not.toContain('school-b');

    const controlPlaneSearch = await search.page(support, { limit: 100 });
    expect(controlPlaneSearch.data.map((row) => row.resource_type)).toEqual([
      'Tenant',
    ]);

    // The elevation triple (purpose, approved scope, unexpired) is what a
    // support actor needs for any cross-tenant read; without it the read is
    // denied, and expiry mid-export stops the next chunk and alerts the owner.
    const denials: string[] = [];
    await expect(
      assertCrossTenantReadAllowed(ATTEMPT, null, NOW, (fact) => {
        denials.push(fact.reason);
        return Promise.resolve();
      }),
    ).rejects.toMatchObject({ code: ErrorCode.SUPPORT_ELEVATION_REQUIRED });
    expect(denials).toHaveLength(1);
    const alerts: string[] = [];
    const alert = (reason: string) => {
      alerts.push(reason);
      return Promise.resolve();
    };
    expect(
      await guardExportChunk(ATTEMPT, COMPLETE_ELEVATION, NOW, alert, true),
    ).toBe(true);
    expect(
      await guardExportChunk(
        ATTEMPT,
        COMPLETE_ELEVATION,
        COMPLETE_ELEVATION.expires_at.getTime() + 1,
        alert,
        true,
      ),
    ).toBe(false);
    expect(alerts).toEqual(['EXPIRED']);

    // The mutated retained event denies both disclosure paths, without the
    // event id or its payload.
    const tampered = await build({
      verify: (ids) =>
        Promise.resolve({
          status: 'VERIFIED',
          mutatedIds: ids.filter((id) => id === controlPlane.id),
        }),
    });
    const readErr = await tampered
      .page(support, { limit: 100 })
      .catch((e: unknown) => e);
    expect((readErr as DomainException).code).toBe(
      ErrorCode.AUDIT_INTEGRITY_TAMPERED,
    );
    expect(
      JSON.stringify((readErr as DomainException).getResponse()),
    ).not.toContain(controlPlane.id);
    expect(
      JSON.stringify((readErr as DomainException).getResponse()),
    ).not.toContain('PAYLOAD-SENSITIVE');

    const snapshot = await tampered.createSnapshot(support, {
      intent_id: '88888888-8888-4888-8888-888888888888',
    });
    const exportErr = await tampered
      .page(support, { snapshot_id: snapshot.id, limit: 100 })
      .catch((e: unknown) => e);
    expect((exportErr as DomainException).code).toBe(
      ErrorCode.AUDIT_INTEGRITY_TAMPERED,
    );
  });
});
