import { Test } from '@nestjs/testing';
import {
  AuditSearchService,
  buildAuditSearchWhere,
} from './audit-search.service';
import type { AuditSearchScope } from './audit-search.service';
import {
  AuditSearchSnapshotService,
  type BoundAuditSearchCaller,
} from './audit-search-snapshot.service';
import {
  AUDIT_INTEGRITY_VERDICT_SOURCE,
  UnverifiedAuditIntegritySource,
} from './audit-integrity-verdict.helper';
import { auditRow, inMemoryAuditPrisma } from './audit-search-fixture.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CONTROL_PLANE_AUDIT_RESOURCE_TYPES } from './audit-search.constants';
import {
  boundToAsOf,
  canonicalFilters,
  snapshotRequestDigest,
} from './audit-snapshot-query.helper';

/**
 * FR-001: tenant, school, resource, actor, time and filter predicates are all
 * inside the database where clause (before paging and counts).
 * FR-002: the operator searches control-plane facts only (LB-06-F09, O-37-1).
 */
describe('FR-001 / FR-002 audit search predicates and operator control-plane scope', () => {
  const school = { tenantId: 't-1', operator: false, schoolIds: ['school-a'] };
  const op = { tenantId: null, operator: true, schoolIds: [] };

  it('FR-001: every filter becomes a predicate next to tenant and school', () => {
    const where = buildAuditSearchWhere(school, {
      actor_id: 'u-1',
      action: 'UPDATE',
      entity_type: 'students',
      entity_id: 'e-1',
      created_from: '2026-10-01T00:00:00Z',
      created_to: '2026-11-01T00:00:00Z',
    });
    expect(where).toMatchObject({
      tenant_id: 't-1',
      school_id: 'school-a',
      user_id: 'u-1',
      action: 'UPDATE',
      resource_type: 'students',
      resource_id: 'e-1',
    });
    expect(where.created_at).toEqual({
      gte: new Date('2026-10-01T00:00:00Z'),
      lt: new Date('2026-11-01T00:00:00Z'),
    });
  });

  it('FR-001: a snapshot bound keeps every scope predicate and adds the as-of ceiling', () => {
    const asOf = new Date('2026-11-10T00:00:00Z');
    const bounded = boundToAsOf(buildAuditSearchWhere(school, {}), asOf);
    expect(bounded).toEqual({
      AND: [
        { tenant_id: 't-1', school_id: 'school-a' },
        { created_at: { lte: asOf } },
      ],
    });
  });

  it('FR-001: the request digest changes with scope, so a cursor cannot cross scopes', () => {
    const filters = canonicalFilters({ action: 'UPDATE' });
    expect(snapshotRequestDigest(filters, school)).not.toBe(
      snapshotRequestDigest(filters, { ...school, schoolIds: ['school-b'] }),
    );
  });

  it('FR-002: the operator predicate is the closed control-plane allowlist, with no tenant default', () => {
    const where = buildAuditSearchWhere(op, {});
    expect(where.resource_type).toEqual({
      in: [...CONTROL_PLANE_AUDIT_RESOURCE_TYPES],
    });
    expect(where.school_id).toBeUndefined();
  });

  it('FR-002: an operator asking for school content matches nothing (empty IN), never the content', () => {
    for (const entity of [
      'students',
      'grades',
      'medical_records',
      'impersonation.start',
    ]) {
      expect(
        buildAuditSearchWhere(op, { entity_type: entity }).resource_type,
      ).toEqual({ in: [] });
    }
  });

  it('FR-002: the allowlist holds no school-content or support-access resource type', () => {
    expect(
      Array.from(CONTROL_PLANE_AUDIT_RESOURCE_TYPES).length,
    ).toBeGreaterThan(0);
    for (const t of CONTROL_PLANE_AUDIT_RESOURCE_TYPES) {
      expect(t).not.toMatch(
        /student|grade|attendance|medical|invoice|impersonation/i,
      );
    }
  });

  const searcher: BoundAuditSearchCaller = {
    principalId: 'admin-a',
    tenantId: 't-1',
    operator: false,
    organizationIds: ['org-a'],
  };
  const scope: AuditSearchScope = {
    tenantId: 't-1',
    operator: false,
    schoolIds: ['school-a'],
  };

  async function snapshotService(rows: ReturnType<typeof auditRow>[]) {
    const fake = inMemoryAuditPrisma(rows);
    const module = await Test.createTestingModule({
      providers: [
        AuditSearchSnapshotService,
        { provide: PrismaService, useValue: fake.prisma },
        {
          provide: AuditSearchService,
          useValue: { resolveScope: () => Promise.resolve(scope) },
        },
        {
          provide: AUDIT_INTEGRITY_VERDICT_SOURCE,
          useValue: new UnverifiedAuditIntegritySource(),
        },
      ],
    }).compile();
    return {
      service: module.get(AuditSearchSnapshotService),
      written: fake.written,
    };
  }

  it('BP-AUDIT-SEARCH-001 applies tenant, school, actor, time and resource predicates to the page and to the cohort count, and returns no payload', async () => {
    const own = [
      auditRow({
        user_id: 'u-9',
        resource_type: 'students',
        created_at: new Date('2026-10-01T00:00:00Z'),
      }),
      auditRow({
        user_id: 'u-9',
        resource_type: 'students',
        created_at: new Date('2026-10-02T00:00:00Z'),
      }),
      auditRow({
        user_id: 'u-9',
        resource_type: 'students',
        created_at: new Date('2026-10-03T00:00:00Z'),
      }),
      auditRow({
        user_id: 'u-9',
        resource_type: 'Grade',
        created_at: new Date('2026-10-04T00:00:00Z'),
      }),
      auditRow({
        user_id: 'u-9',
        resource_type: 'Grade',
        created_at: new Date('2026-10-05T00:00:00Z'),
      }),
    ];
    const sibling = Array.from({ length: 4 }, () =>
      auditRow({
        school_id: 'school-b',
        user_id: 'u-9',
        resource_type: 'students',
      }),
    );
    const foreign = auditRow({
      tenant_id: 't-2',
      user_id: 'u-9',
      resource_type: 'students',
    });
    const { service } = await snapshotService([...own, ...sibling, foreign]);

    const page = await service.page(searcher, {
      limit: 100,
      actor_id: 'u-9',
      entity_type: 'students',
    });
    // tenant + school + actor + resource predicates applied inside the read.
    expect(page.data).toHaveLength(3);
    expect(page.data.every((row) => row.resource_type === 'students')).toBe(
      true,
    );
    expect(
      page.data.every(
        (row) => row.tenant_id === 't-1' && row.school_id === 'school-a',
      ),
    ).toBe(true);
    // Redaction: metadata only, never the payload, the address or the agent.
    expect(JSON.stringify(page)).not.toContain('PAYLOAD-SENSITIVE');
    for (const row of page.data) {
      expect(Object.keys(row)).not.toContain('changes');
      expect(Object.keys(row)).not.toContain('ip_address');
    }

    // The time predicate narrows the same scoped read.
    const windowed = await service.page(searcher, {
      limit: 100,
      actor_id: 'u-9',
      entity_type: 'students',
      created_from: '2026-10-02T00:00:00Z',
    });
    expect(windowed.data).toHaveLength(2);

    // The predicates are also inside the cohort count: 3 students in the one
    // school, never the five own-school rows, the four sibling rows or the
    // foreign tenant's row that sit in the same table.
    const snapshot = await service.createSnapshot(searcher, {
      intent_id: '77777777-7777-4777-8777-777777777777',
      actor_id: 'u-9',
      entity_type: 'students',
    });
    expect(snapshot.cohort_count).toBe(3);
  });
});
