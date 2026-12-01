import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  AuditSearchService,
  AUDIT_SEARCH_SELECT,
  buildAuditSearchWhere,
  type AuditSearchCaller,
} from './audit-search.service';
import { AuditSearchQueryDto } from './dto/audit-search-query.dto';
import { CONTROL_PLANE_AUDIT_RESOURCE_TYPES } from './audit-search.constants';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from './audit.service';
import { g42Id } from '../common/g42-list-semantics.spec-helper';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A1 = 'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
const SCHOOL_A2 = 'aaaaaaa2-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
const SCHOOL_B1 = 'bbbbbbb1-bbbb-4bbb-8bbb-bbbbbbbbbbb1';

const ORG_A1 = 'ccccccc1-cccc-4ccc-8ccc-ccccccccccc1';
const ORG_A2 = 'ccccccc2-cccc-4ccc-8ccc-ccccccccccc2';
const ORG_B1 = 'ccccccc3-cccc-4ccc-8ccc-ccccccccccc3';
// schools.organization_id is unique: one school per organization (schema.prisma).
const ORG_OF: Record<string, string> = {
  [SCHOOL_A1]: ORG_A1,
  [SCHOOL_A2]: ORG_A2,
  [SCHOOL_B1]: ORG_B1,
};

/** Role rows carry organization ids; the service maps them to school ids. */
const schoolAdmin = (schoolIds: string[]): AuditSearchCaller => ({
  tenantId: TENANT_A,
  operator: false,
  organizationIds: schoolIds.map((id) => ORG_OF[id]),
});
const operator: AuditSearchCaller = {
  tenantId: null,
  operator: true,
  organizationIds: [],
};
const query = (q: Partial<AuditSearchQueryDto> = {}): AuditSearchQueryDto =>
  Object.assign(new AuditSearchQueryDto(), q);

describe('AuditSearchService', () => {
  let service: AuditSearchService;
  // Cursors are MAC-protected under the LIST_CURSOR purpose key (test-only root).
  const saved = process.env.ENCRYPTION_KEY;
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = 'audit-search-service-test-root-0123456789';
    resetPurposeKeysForTest();
  });
  afterAll(() => {
    if (saved === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = saved;
    resetPurposeKeysForTest();
  });

  const mockPrisma = {
    audit_logs: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    // The keyset page: ids and exact sort text (PostgreSQL), then Prisma hydrates.
    $queryRaw: jest.fn().mockResolvedValue([]),
    schools: {
      findMany: jest
        .fn()
        .mockImplementation(
          ({ where }: { where: { organization_id: { in: string[] } } }) =>
            Promise.resolve(
              Object.entries(ORG_OF)
                .filter(([, org]) => where.organization_id.in.includes(org))
                .map(([id]) => ({ id })),
            ),
        ),
    },
  };

  const mockAudit = { logAwait: jest.fn().mockResolvedValue(undefined) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditSearchService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();
    service = module.get(AuditSearchService);
  });

  afterEach(() => jest.clearAllMocks());

  /** One keyset page: the SQL returns these ids in order, Prisma hydrates them. */
  const pageOf = (rows: { id: string; created_at: Date }[]) => {
    mockPrisma.$queryRaw.mockResolvedValueOnce(
      rows.map((r) => ({
        id: r.id,
        sort: r.created_at.toISOString().replace('Z', '000Z'),
      })),
    );
    mockPrisma.audit_logs.findMany.mockResolvedValueOnce(rows);
  };
  // The count runs over the same where as the page SQL.
  const lastWhere = () => mockPrisma.audit_logs.count.mock.calls[0][0].where;

  describe('school administrator (positive)', () => {
    it('scopes to the caller tenant AND the one school they hold a role in', async () => {
      await service.search(schoolAdmin([SCHOOL_A1]), query());
      expect(lastWhere()).toEqual(
        expect.objectContaining({ tenant_id: TENANT_A, school_id: SCHOOL_A1 }),
      );
    });

    it('selects metadata only: no changes/payload, ip or user agent', async () => {
      await service.search(schoolAdmin([SCHOOL_A1]), query());
      const select = mockPrisma.audit_logs.findMany.mock.calls[0][0].select;
      expect(select).toEqual(AUDIT_SEARCH_SELECT);
      expect(select).not.toHaveProperty('changes');
      expect(select).not.toHaveProperty('ip_address');
      expect(select).not.toHaveProperty('user_agent');
      expect(select).not.toHaveProperty('error_message');
    });

    it('applies actor, action, entity and time-range filters', async () => {
      await service.search(
        schoolAdmin([SCHOOL_A1]),
        query({
          actor_id: '33333333-3333-4333-8333-333333333333',
          action: 'UPDATE',
          entity_type: 'Grade',
          entity_id: '44444444-4444-4444-8444-444444444444',
          created_from: '2026-01-01T00:00:00Z',
          created_to: '2026-02-01T00:00:00Z',
        }),
      );
      expect(lastWhere()).toEqual(
        expect.objectContaining({
          user_id: '33333333-3333-4333-8333-333333333333',
          action: 'UPDATE',
          resource_type: 'Grade',
          resource_id: '44444444-4444-4444-8444-444444444444',
          created_at: {
            gte: new Date('2026-01-01T00:00:00Z'),
            lt: new Date('2026-02-01T00:00:00Z'),
          },
        }),
      );
    });

    it('takes the named school when it is inside caller scope (multi-school)', async () => {
      await service.search(
        schoolAdmin([SCHOOL_A1, SCHOOL_A2]),
        query({ school_id: SCHOOL_A2 }),
      );
      expect(lastWhere().school_id).toBe(SCHOOL_A2);
    });
  });

  describe('school administrator (negative)', () => {
    it('denies a named school outside caller scope (cross-school) without querying', async () => {
      await expect(
        service.search(
          schoolAdmin([SCHOOL_A1]),
          query({ school_id: SCHOOL_B1 }),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.audit_logs.findMany).not.toHaveBeenCalled();
    });

    // FR-013 / US-37.5 (BP-SUPPORT-EXCEPTIONAL-ACCESS-001): the cross-tenant
    // read is denied AND audited, and the audit fact carries no payload and no
    // protected identifier. The foreign tenant and school are the probe.
    it('FR-013 / US-37.5: a cross-tenant read is denied and audited with no payload', async () => {
      await expect(
        service.search(
          schoolAdmin([SCHOOL_A1]),
          query({ tenant_id: TENANT_B, school_id: SCHOOL_B1 }),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(mockPrisma.audit_logs.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.audit_logs.count).not.toHaveBeenCalled();
      expect(mockAudit.logAwait).toHaveBeenCalledTimes(1);
      const fact = mockAudit.logAwait.mock.calls[0][0];
      expect(fact).toEqual({
        tenantId: TENANT_A,
        userId: null,
        action: 'READ',
        resourceType: 'audit_search',
        changes: { denied: true, reason: 'AUDIT_SEARCH_SCOPE_DENIED' },
      });
      const serialized = JSON.stringify(fact);
      expect(serialized).not.toContain(TENANT_B);
      expect(serialized).not.toContain(SCHOOL_B1);
    });

    // FR-006 (BP-BLUEPRINT-0081-001): a forged identifier in the query is
    // denied by NestJS; the response and the denial fact carry no protected
    // payload or identifier.
    it('FR-006: a forged school id in the query is denied with no protected identifier in the record', async () => {
      await expect(
        service.search(
          { ...schoolAdmin([SCHOOL_A1]), actorId: 'user-a' },
          query({ school_id: SCHOOL_B1, entity_id: SCHOOL_B1 }),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(mockPrisma.audit_logs.findMany).not.toHaveBeenCalled();
      const fact = mockAudit.logAwait.mock.calls[0][0];
      expect(fact.userId).toBe('user-a');
      expect(JSON.stringify(fact)).not.toContain(SCHOOL_B1);
    });

    it('does not audit a denial when there is no tenant context to attribute it to', async () => {
      await expect(
        service.search(
          { tenantId: null, operator: false, organizationIds: [] },
          query(),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockAudit.logAwait).not.toHaveBeenCalled();
    });

    it('ignores a body/query tenant_id: tenant is always the JWT tenant (cross-tenant)', async () => {
      await service.search(
        schoolAdmin([SCHOOL_A1]),
        query({ tenant_id: TENANT_B }),
      );
      expect(lastWhere().tenant_id).toBe(TENANT_A);
      expect(lastWhere().tenant_id).not.toBe(TENANT_B);
    });

    it('denies when the caller holds no school-scoped role (tenant-wide only)', async () => {
      await expect(
        service.search(schoolAdmin([]), query()),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.audit_logs.findMany).not.toHaveBeenCalled();
    });

    it('requires school_id when the caller holds more than one school', async () => {
      await expect(
        service.search(schoolAdmin([SCHOOL_A1, SCHOOL_A2]), query()),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.audit_logs.findMany).not.toHaveBeenCalled();
    });

    it('denies a caller with no tenant context', () => {
      expect(() =>
        buildAuditSearchWhere(
          { tenantId: null, operator: false, schoolIds: [SCHOOL_A1] },
          query(),
        ),
      ).toThrow(ForbiddenException);
    });
  });

  describe('platform operator (LB-06-F09 control-plane only)', () => {
    it('restricts resource_type to the closed control-plane allowlist, across tenants', async () => {
      await service.search(operator, query());
      expect(lastWhere()).toEqual({
        resource_type: { in: [...CONTROL_PLANE_AUDIT_RESOURCE_TYPES] },
      });
      expect(lastWhere()).not.toHaveProperty('tenant_id');
      expect(lastWhere()).not.toHaveProperty('school_id');
    });

    it('returns no rows for an entity outside the allowlist (school content)', () => {
      const where = buildAuditSearchWhere(
        { tenantId: null, operator: true, schoolIds: [] },
        query({ entity_type: 'Grade' }),
      );
      expect(where.resource_type).toEqual({ in: [] });
    });

    it('keeps an allowlisted entity filter', () => {
      const where = buildAuditSearchWhere(
        { tenantId: null, operator: true, schoolIds: [] },
        query({ entity_type: 'Tenant' }),
      );
      expect(where.resource_type).toEqual({ in: ['Tenant'] });
    });

    it('never selects the payload column', async () => {
      await service.search(operator, query());
      expect(
        mockPrisma.audit_logs.findMany.mock.calls[0][0].select,
      ).not.toHaveProperty('changes');
    });
  });

  describe('keyset pagination', () => {
    it('caps the page at limit, orders deterministically and emits a cursor when more rows exist', async () => {
      const rows = Array.from({ length: 3 }, (_, i) => ({
        id: g42Id(i + 1),
        created_at: new Date(2026, 0, 3 - i),
      }));
      pageOf(rows);
      mockPrisma.audit_logs.count.mockResolvedValueOnce(9);

      const page = await service.search(
        schoolAdmin([SCHOOL_A1]),
        query({ limit: 2 }),
      );

      // One lookahead row beyond the limit, newest first (created_at DESC, id DESC).
      const raw = mockPrisma.$queryRaw.mock.calls[0][0];
      expect(raw.values.at(-1)).toBe(3);
      expect(raw.text).toContain('ORDER BY t.created_at DESC, t.id DESC');
      expect(page.data).toHaveLength(2);
      expect(page.meta).toEqual(
        expect.objectContaining({ total: 9, limit: 2, hasMore: true }),
      );
      expect(page.meta.nextCursor).toEqual(expect.any(String));
    });

    it('returns a null cursor on the last page', async () => {
      pageOf([{ id: 'only', created_at: new Date() }]);
      const page = await service.search(
        schoolAdmin([SCHOOL_A1]),
        query({ limit: 2 }),
      );
      expect(page.meta.hasMore).toBe(false);
      expect(page.meta.nextCursor).toBeNull();
    });

    it('rejects a malformed cursor before querying', async () => {
      await expect(
        service.search(schoolAdmin([SCHOOL_A1]), query({ after: '%%%' })),
      ).rejects.toThrow();
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
      expect(mockPrisma.audit_logs.findMany).not.toHaveBeenCalled();
    });
  });
});
