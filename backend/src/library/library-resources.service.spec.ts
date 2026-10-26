import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { LibraryResourcesService } from './library-resources.service';
import { PrismaService } from '../prisma/prisma.service';
import { ResourceAccessLevel } from './dto/library-resources.dto';

/**
 * Tagged fixtures: every row's title states what it IS, so a value arriving
 * from the wrong source cannot coincidentally satisfy an assertion.
 * Caller under test is `u1` in tenant `t1`.
 */
const RESOURCES = [
  {
    id: 'pub-1',
    tenant_id: 't1',
    deleted_at: null,
    is_published: true,
    created_by: 'author-x',
    resource_type: 'course_material',
    title: 'PUBLISHED-VISIBLE',
  },
  {
    id: 'draft-other',
    tenant_id: 't1',
    deleted_at: null,
    is_published: false,
    created_by: 'author-x',
    resource_type: 'assessment',
    title: 'DRAFT-SECRET-ASSESSMENT',
  },
  {
    id: 'draft-mine',
    tenant_id: 't1',
    deleted_at: null,
    is_published: false,
    created_by: 'u1',
    resource_type: 'assessment',
    title: 'DRAFT-OWN',
  },
  {
    id: 'draft-granted',
    tenant_id: 't1',
    deleted_at: null,
    is_published: false,
    created_by: 'author-x',
    resource_type: 'assessment',
    title: 'DRAFT-GRANTED-TO-U1',
  },
  {
    id: 'other-tenant',
    tenant_id: 't2',
    deleted_at: null,
    is_published: true,
    created_by: 'author-x',
    resource_type: 'assessment',
    title: 'OTHER-TENANT',
  },
  {
    id: 'soft-deleted',
    tenant_id: 't1',
    deleted_at: new Date('2026-01-01T00:00:00.000Z'),
    is_published: true,
    created_by: 'author-x',
    resource_type: 'assessment',
    title: 'SOFT-DELETED',
  },
];

/**
 * One live grant plus four that must NOT count: expired, addressed to another
 * user, issued in another tenant, and written against a different
 * resource_type. Together they pin every dimension of the grant predicate.
 */
const GRANTS = [
  {
    id: 'g-live',
    tenant_id: 't1',
    resource_type: 'shared_resource',
    resource_id: 'draft-granted',
    user_id: 'u1',
    permission: 'view',
    expires_at: null,
  },
  {
    id: 'g-expired',
    tenant_id: 't1',
    resource_type: 'shared_resource',
    resource_id: 'draft-other',
    user_id: 'u1',
    permission: 'view',
    expires_at: new Date('2020-01-01T00:00:00.000Z'),
  },
  {
    id: 'g-other-user',
    tenant_id: 't1',
    resource_type: 'shared_resource',
    resource_id: 'draft-other',
    user_id: 'someone-else',
    permission: 'view',
    expires_at: null,
  },
  {
    id: 'g-other-tenant',
    tenant_id: 't2',
    resource_type: 'shared_resource',
    resource_id: 'draft-other',
    user_id: 'u1',
    permission: 'view',
    expires_at: null,
  },
  {
    id: 'g-wrong-type',
    tenant_id: 't1',
    resource_type: 'book',
    resource_id: 'draft-other',
    user_id: 'u1',
    permission: 'view',
    expires_at: null,
  },
];

/**
 * Minimal in-memory evaluator for the WHERE shapes this service builds, so the
 * access tests assert on ROWS RETURNED rather than on a query object.
 */
function matches(row: any, where: any): boolean {
  return Object.entries(where ?? {}).every(([key, cond]) => {
    if (key === 'OR') return (cond as any[]).some((c) => matches(row, c));
    if (key === 'AND') return (cond as any[]).every((c) => matches(row, c));
    const value = row[key];
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as Record<string, any>;
      if ('in' in c) return c.in.includes(value);
      if ('not' in c) return value !== c.not;
      if ('gt' in c) return value != null && value > c.gt;
      return false;
    }
    return (value ?? null) === (cond ?? null);
  });
}

describe('LibraryResourcesService', () => {
  let service: LibraryResourcesService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
      shared_resources: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
      },
      organizations: { findFirst: jest.fn() },
      profiles: {
        findFirst: jest.fn().mockResolvedValue({ id: 'grantee' }),
      },
      resource_permissions: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      resource_usage_logs: { create: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryResourcesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(LibraryResourcesService);
    // Default caller: a plain TEACHER — the role the draft leak exposed.
    prisma.user_roles.findMany.mockResolvedValue([{ role: 'teacher' }]);
    prisma.resource_permissions.findMany.mockResolvedValue([]);
    prisma.resource_permissions.findFirst.mockResolvedValue(null);
  });

  afterEach(() => jest.clearAllMocks());

  /** Back the mocked Prisma with the fixture tables above. */
  function wireData(grants: any[] = GRANTS) {
    prisma.shared_resources.findMany.mockImplementation(
      async ({ where, take }: any) =>
        RESOURCES.filter((r) => matches(r, where)).slice(
          0,
          take ?? RESOURCES.length,
        ),
    );
    prisma.shared_resources.findFirst.mockImplementation(
      async ({ where }: any) =>
        RESOURCES.find((r) => matches(r, where)) ?? null,
    );
    prisma.resource_permissions.findMany.mockImplementation(
      async ({ where }: any) =>
        grants
          .filter((g) => matches(g, where))
          .map((g) => ({ resource_id: g.resource_id })),
    );
    prisma.resource_permissions.findFirst.mockImplementation(
      async ({ where }: any) => grants.find((g) => matches(g, where)) ?? null,
    );
  }

  const idsOf = (rows: any[]) => rows.map((r) => r.id);

  describe('list', () => {
    // ---- F0919 regression -------------------------------------------------
    // list() used to filter on tenant_id/deleted_at/resource_type alone, so an
    // UNPUBLISHED assessment authored by someone else came back in full to any
    // teacher in the tenant.
    it("hides another author's unpublished draft from a teacher with no grant", async () => {
      wireData([]);

      const { data: rows } = await service.list('u1', 't1', {});
      const ids = idsOf(rows);

      expect(ids.length).toBeGreaterThan(0);
      expect(ids).not.toContain('draft-other');
      expect(rows.map((r: any) => r.title)).not.toContain(
        'DRAFT-SECRET-ASSESSMENT',
      );
      // …while the caller's own draft and published rows still come back.
      expect(ids).toContain('draft-mine');
      expect(ids).toContain('pub-1');
    });

    // ---- F0919 regression: grants were written but never read --------------
    // The one live grant addressed to u1 reveals its resource. The four decoy
    // grants (expired / other user / other tenant / other resource_type) all
    // point at `draft-other`, which must stay hidden.
    it('reveals a draft to the grantee, and only for a live in-tenant grant', async () => {
      wireData();

      const ids = idsOf((await service.list('u1', 't1', {})).data);

      expect(ids).toContain('draft-granted');
      expect(ids).not.toContain('draft-other');
    });

    // ---- preservation -----------------------------------------------------
    it('still returns published resources to a teacher holding no grants', async () => {
      wireData([]);

      const { data: rows } = await service.list('u1', 't1', {});

      expect(rows.length).toBeGreaterThan(0);
      expect(idsOf(rows)).toContain('pub-1');
    });

    it('lets a library manager (principal, via a legacy alias row) see tenant drafts', async () => {
      wireData([]);
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'headmaster' }]);

      const ids = idsOf((await service.list('u1', 't1', {})).data);

      expect(ids).toContain('draft-other');
      expect(ids).toContain('draft-mine');
      expect(prisma.resource_permissions.findMany).not.toHaveBeenCalled();
    });

    it('scopes to the caller tenant, excludes soft-deleted rows, and applies the type filter', async () => {
      wireData([]);

      const ids = idsOf(
        (await service.list('u1', 't1', { resource_type: 'assessment' })).data,
      );

      expect(ids).toEqual(['draft-mine']);
      expect(ids).not.toContain('other-tenant');
      expect(ids).not.toContain('soft-deleted');
      expect(ids).not.toContain('pub-1'); // course_material, filtered out by type
    });

    it('pages with a lookahead row, a stable order and an honest hasMore', async () => {
      wireData([]);

      const first = await service.list('u1', 't1', { limit: 1 });
      expect(first.data).toHaveLength(1);
      expect(first.meta).toEqual({ page: 1, limit: 1, hasMore: true });
      const args = prisma.shared_resources.findMany.mock.calls[0][0];
      expect(args.take).toBe(2);
      expect(args.skip).toBe(0);
      expect(args.orderBy).toEqual([{ created_at: 'desc' }, { id: 'desc' }]);

      await service.list('u1', 't1', { page: 3, limit: 10 });
      const third = prisma.shared_resources.findMany.mock.calls[1][0];
      expect(third.skip).toBe(20);
      expect(third.take).toBe(11);
    });

    it('returns an empty page when the tenant genuinely has nothing readable', async () => {
      wireData([]);
      prisma.shared_resources.findMany.mockResolvedValue([]);

      await expect(service.list('u1', 't1', {})).resolves.toEqual({
        success: true,
        data: [],
        meta: { page: 1, limit: 25, hasMore: false },
      });
    });
  });

  describe('create', () => {
    it('stamps tenant + created_by from the JWT and folds tags/file_paths into content', async () => {
      prisma.shared_resources.create.mockResolvedValue({ id: 'new1' });

      await service.create(
        {
          title: 'Biology Notes',
          resource_type: 'course_material',
          tags: ['biology'],
          file_paths: ['t1/notes.pdf'],
          is_published: true,
        },
        'u1',
        't1',
      );

      expect(prisma.shared_resources.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 't1',
          created_by: 'u1',
          title: 'Biology Notes',
          resource_type: 'course_material',
          is_published: true,
          published_at: expect.any(Date),
          content: { tags: ['biology'], file_paths: ['t1/notes.pdf'] },
        }),
      });
    });

    it('refuses a file path outside the caller tenant prefix', async () => {
      await expect(
        service.create(
          { title: 'x', file_paths: ['t1/ok.pdf', 't2/other.pdf'] },
          'u1',
          't1',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.shared_resources.create).not.toHaveBeenCalled();
    });

    it('defaults published_at to null when not publishing and defaults arrays', async () => {
      prisma.shared_resources.create.mockResolvedValue({ id: 'new2' });
      await service.create({ title: 'Draft', is_published: false }, 'u1', 't1');
      const data = prisma.shared_resources.create.mock.calls[0][0].data;
      expect(data.published_at).toBeNull();
      expect(data.content).toEqual({ tags: [], file_paths: [] });
    });

    it('stamps school_id from the validated organization_id only', async () => {
      prisma.shared_resources.create.mockResolvedValue({ id: 'new4' });
      prisma.organizations.findFirst.mockResolvedValue({ id: 'org1' });
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', organization_id: 'org1' },
      ]);
      await service.create(
        {
          title: 'X',
          is_published: false,
          organization_id: 'org1',
        },
        'u1',
        't1',
      );
      expect(
        prisma.shared_resources.create.mock.calls[0][0].data.school_id,
      ).toBe('org1');
    });

    it('refuses a no-school create from a school-scoped caller', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', organization_id: 'org1' },
      ]);
      await expect(
        service.create({ title: 'X', is_published: false }, 'u1', 't1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.shared_resources.create).not.toHaveBeenCalled();
    });

    it('rejects an empty organization_id for any caller instead of storing a tenant-wide resource (round-39)', async () => {
      for (const roles of [
        [{ role: 'teacher', organization_id: 'org1' }],
        [{ role: 'admin' }],
      ]) {
        prisma.user_roles.findMany.mockResolvedValue(roles);
        await expect(
          service.create(
            { title: 'X', is_published: false, organization_id: '' },
            'u1',
            't1',
          ),
        ).rejects.toBeInstanceOf(BadRequestException);
      }
      expect(prisma.shared_resources.create).not.toHaveBeenCalled();
    });

    it('rejects a whitespace-only organization_id instead of storing a tenant-wide resource', async () => {
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      await expect(
        service.create(
          { title: 'X', is_published: false, organization_id: '  ' },
          'u1',
          't1',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.shared_resources.create).not.toHaveBeenCalled();
    });

    it('rejects an organization_id outside the caller tenant', async () => {
      prisma.organizations.findFirst.mockResolvedValue(null);
      await expect(
        service.create(
          { title: 'X', is_published: false, organization_id: 'org-other' },
          'u1',
          't1',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.shared_resources.create).not.toHaveBeenCalled();
    });
  });

  describe('publish / grantPermission object-level authorization', () => {
    // The read predicate (buildResourceListWhere) grants read via
    // is_published OR created_by OR an active resource_permissions grant. Both
    // WRITE paths used to require only that the resource was in the caller's
    // tenant, so any teacher could publish a colleague's draft tenant-wide, or
    // mint themselves a grant on it — the read rule bypassing itself. Worse, a
    // teacher holding only a `view` grant could re-grant at any level.
    it('REGRESSION: a non-creator, non-manager cannot publish a colleague draft', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({
        id: 'res1',
        created_by: 'someone-else',
      });
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'teacher' }]);

      await expect(service.publish('res1', 'u1', 't1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.shared_resources.update).not.toHaveBeenCalled();
    });

    it('REGRESSION: a non-creator, non-manager cannot grant themselves access', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({
        id: 'res1',
        created_by: 'someone-else',
      });
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'teacher' }]);

      await expect(
        service.grantPermission(
          { resource_id: 'res1', access_level: 'view', user_id: 'u1' } as never,
          'u1',
          't1',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.resource_permissions.create).not.toHaveBeenCalled();
    });

    it('refuses with 404, not 403, so ids cannot be probed', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({
        id: 'res1',
        created_by: 'someone-else',
      });
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'teacher' }]);

      await expect(service.publish('res1', 'u1', 't1')).rejects.toThrow(
        'Shared resource not found',
      );
    });

    it('PRESERVATION: a library manager may still publish what they did not create', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({
        id: 'res1',
        created_by: 'someone-else',
      });
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'principal' }]);
      prisma.shared_resources.update.mockResolvedValue({ id: 'res1' });

      await expect(service.publish('res1', 'u1', 't1')).resolves.toBeDefined();
      expect(prisma.shared_resources.update).toHaveBeenCalled();
    });
  });

  describe('publish', () => {
    it('flips is_published and stamps published_at', async () => {
      // The CREATOR publishes their own resource — the legitimate case.
      prisma.shared_resources.findFirst.mockResolvedValue({
        id: 'res1',
        created_by: 'u1',
      });
      prisma.shared_resources.update.mockResolvedValue({ id: 'res1' });

      await service.publish('res1', 'u1', 't1');

      expect(prisma.shared_resources.findFirst).toHaveBeenCalledWith({
        where: { id: 'res1', tenant_id: 't1', deleted_at: null },
        select: { id: true, created_by: true, organization_id: true },
      });
      expect(prisma.shared_resources.update).toHaveBeenCalledWith({
        where: {
          id: 'res1',
          tenant_id: 't1',
          organization_id: null,
          deleted_at: null,
        },
        data: expect.objectContaining({
          is_published: true,
          published_at: expect.any(Date),
        }),
      });
    });

    it('does not publish a resource soft-deleted after the authorizing read', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({
        id: 'res1',
        created_by: 'u1',
        organization_id: null,
      });
      prisma.shared_resources.update.mockImplementation(
        async ({ where }: any) => {
          if (where.deleted_at !== null) return { id: 'res1' };
          throw new Error('Record to update not found.');
        },
      );
      await expect(service.publish('res1', 'u1', 't1')).rejects.toThrow(
        'Record to update not found.',
      );
    });

    it('throws 404 for a resource outside the caller tenant', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue(null);
      await expect(service.publish('res1', 'u1', 't1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.shared_resources.update).not.toHaveBeenCalled();
    });
  });

  describe('grantPermission', () => {
    const SCHOOL_A = 'school-a';
    const SCHOOL_B = 'school-b';
    const PROFILES = [
      { id: 'a-user', tenant_id: 't1', organization_id: SCHOOL_A },
      { id: 'b-user', tenant_id: 't1', organization_id: SCHOOL_B },
      { id: 'floating', tenant_id: 't1', organization_id: null },
      { id: 'a-user-t2', tenant_id: 't2', organization_id: SCHOOL_A },
      {
        id: 'inactive-a',
        tenant_id: 't1',
        organization_id: SCHOOL_A,
        status: 'suspended',
      },
      {
        id: 'archived-a',
        tenant_id: 't1',
        organization_id: SCHOOL_A,
        archived_at: new Date('2026-01-01T00:00:00.000Z'),
      },
    ];

    /** Fake grantee tables that evaluate the `where` the code passes. */
    function wireGrantee(roleRows: any[] = []) {
      prisma.profiles.findFirst.mockImplementation(async ({ where }: any) => {
        const row = PROFILES.find((p) =>
          matches({ status: 'active', archived_at: null, ...p }, where),
        );
        return row
          ? { id: row.id, organization_id: row.organization_id }
          : null;
      });
      prisma.user_roles.findMany.mockImplementation(async ({ where }: any) =>
        where.user_id === 'u1'
          ? [{ role: 'teacher', organization_id: null }]
          : roleRows.filter((r) => matches(r, where)),
      );
    }

    const grant = (userId: string | undefined, resourceOrg = SCHOOL_A) => {
      prisma.shared_resources.findFirst.mockResolvedValue({
        id: 'res1',
        created_by: 'u1',
        organization_id: resourceOrg,
      });
      prisma.resource_permissions.create.mockResolvedValue({ id: 'p9' });
      return service.grantPermission(
        {
          resource_id: 'res1',
          access_level: ResourceAccessLevel.VIEW,
          user_id: userId,
        },
        'u1',
        't1',
      );
    };

    it('refuses a grantee whose only school is a sibling school (round-39)', async () => {
      wireGrantee();
      await expect(grant('b-user')).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.resource_permissions.create).not.toHaveBeenCalled();
    });

    it('grants to a member of the resource school by profile', async () => {
      wireGrantee();
      await grant('a-user');
      expect(prisma.resource_permissions.create).toHaveBeenCalled();
    });

    it('grants to a user placed in the school only by a role row for it', async () => {
      wireGrantee([
        {
          user_id: 'floating',
          tenant_id: 't1',
          role: 'student',
          organization_id: SCHOOL_A,
        },
      ]);
      await grant('floating');
      expect(prisma.resource_permissions.create).toHaveBeenCalled();
    });

    it('refuses a role row for a sibling school and a role row with no school', async () => {
      wireGrantee([
        {
          user_id: 'floating',
          tenant_id: 't1',
          role: 'teacher',
          organization_id: SCHOOL_B,
        },
        {
          user_id: 'floating',
          tenant_id: 't1',
          role: 'admin',
          organization_id: null,
        },
      ]);
      await expect(grant('floating')).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.resource_permissions.create).not.toHaveBeenCalled();
    });

    it('refuses a user of another tenant, an inactive profile and an archived one', async () => {
      wireGrantee();
      for (const id of ['a-user-t2', 'inactive-a', 'archived-a']) {
        await expect(grant(id)).rejects.toBeInstanceOf(NotFoundException);
      }
      expect(prisma.resource_permissions.create).not.toHaveBeenCalled();
    });

    it('lets a user of any tenant school be granted a tenant-wide (no school) resource', async () => {
      wireGrantee();
      await grant('b-user', null as never);
      expect(prisma.resource_permissions.create).toHaveBeenCalled();
    });

    it('rejects a whitespace-only grantee id instead of skipping the school check', async () => {
      wireGrantee();
      await expect(grant('   ')).rejects.toBeInstanceOf(BadRequestException);
      await expect(grant('')).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
      expect(prisma.resource_permissions.create).not.toHaveBeenCalled();
    });

    it('grants with no grantee at all (a tenant-wide grant) without a grantee lookup', async () => {
      wireGrantee();
      await grant(undefined);
      expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
      expect(prisma.resource_permissions.create).toHaveBeenCalled();
    });

    it('refuses a grantee who is not a user of the caller tenant, asking the tenant of the caller', async () => {
      wireGrantee();
      await expect(grant('a-user-t2')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.profiles.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'a-user-t2',
            tenant_id: 't1',
          }),
        }),
      );
    });

    it('maps access_level to permission and stamps granted_by', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({
        id: 'res1',
        created_by: 'u1',
      });
      prisma.resource_permissions.create.mockResolvedValue({ id: 'p1' });

      await service.grantPermission(
        {
          resource_id: 'res1',
          access_level: ResourceAccessLevel.DOWNLOAD,
          expires_at: '2026-12-31T00:00:00.000Z',
        },
        'u1',
        't1',
      );

      expect(prisma.resource_permissions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 't1',
          resource_type: 'shared_resource',
          resource_id: 'res1',
          permission: 'download',
          granted_by: 'u1',
          expires_at: expect.any(Date),
        }),
      });
    });

    it('defaults user_id and expires_at to null when omitted', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({
        id: 'res1',
        created_by: 'u1',
      });
      prisma.resource_permissions.create.mockResolvedValue({ id: 'p2' });

      await service.grantPermission(
        { resource_id: 'res1', access_level: ResourceAccessLevel.VIEW },
        'u1',
        't1',
      );

      const data = prisma.resource_permissions.create.mock.calls[0][0].data;
      expect(data.user_id).toBeNull();
      expect(data.expires_at).toBeNull();
    });

    it('looks up an existing grant by the role-less natural key (never a role grant)', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({
        id: 'res1',
        created_by: 'u1',
      });
      prisma.resource_permissions.create.mockResolvedValue({ id: 'p3' });

      await service.grantPermission(
        { resource_id: 'res1', access_level: ResourceAccessLevel.VIEW },
        'u1',
        't1',
      );

      expect(prisma.resource_permissions.findFirst).toHaveBeenCalledWith({
        where: expect.objectContaining({ user_id: null, role_id: null }),
      });
    });

    it('throws 404 when the resource is not in the caller tenant', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue(null);
      await expect(
        service.grantPermission(
          { resource_id: 'res1', access_level: ResourceAccessLevel.VIEW },
          'u1',
          't1',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refreshes expires_at on a duplicate grant instead of inserting (R85 idempotency upsert)', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({
        id: 'res1',
        created_by: 'u1',
      });
      prisma.resource_permissions.findFirst.mockResolvedValue({ id: 'perm1' });
      prisma.resource_permissions.update.mockResolvedValue({ id: 'perm1' });

      const result = await service.grantPermission(
        {
          resource_id: 'res1',
          access_level: ResourceAccessLevel.DOWNLOAD,
          user_id: 'target-user',
          expires_at: '2027-01-01T00:00:00.000Z',
        },
        'u1',
        't1',
      );

      expect(result).toEqual({ id: 'perm1' });
      expect(prisma.resource_permissions.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          resource_type: 'shared_resource',
          resource_id: 'res1',
          permission: 'download',
          user_id: 'target-user',
          role_id: null,
        },
      });
      expect(prisma.resource_permissions.update).toHaveBeenCalledWith({
        where: { id: 'perm1', tenant_id: 't1' },
        data: { expires_at: expect.any(Date) },
      });
      expect(prisma.resource_permissions.create).not.toHaveBeenCalled();
    });
  });

  describe('a grant is live only while its grantee still belongs', () => {
    const SCHOOL_A = 'school-a';
    const SCHOOL_B = 'school-b';
    const DRAFT = {
      id: 'draft-a',
      tenant_id: 't1',
      deleted_at: null,
      is_published: false,
      created_by: 'author-x',
      organization_id: SCHOOL_A,
      resource_type: 'assessment',
    };
    const grantRow = (over: Record<string, unknown>) => ({
      id: 'g',
      tenant_id: 't1',
      resource_type: 'shared_resource',
      resource_id: 'draft-a',
      user_id: 'u1',
      role_id: null,
      permission: 'view',
      expires_at: null,
      ...over,
    });

    /** The caller u1 is a teacher placed in `callerSchool` (profile school). */
    function wire(
      grants: any[],
      callerSchool: string | null,
      status = 'active',
    ) {
      const profile = {
        id: 'u1',
        tenant_id: 't1',
        organization_id: callerSchool,
        status,
        archived_at: null,
      };
      prisma.profiles.findFirst.mockImplementation(async ({ where }: any) =>
        matches(profile, where)
          ? { id: 'u1', organization_id: callerSchool }
          : null,
      );
      prisma.user_roles.findMany.mockImplementation(async ({ where }: any) =>
        [
          {
            user_id: 'u1',
            tenant_id: 't1',
            role: 'teacher',
            organization_id: callerSchool,
          },
        ].filter((r) => matches(r, where)),
      );
      prisma.shared_resources.findMany.mockImplementation(
        async ({ where }: any) => [DRAFT].filter((r) => matches(r, where)),
      );
      prisma.shared_resources.findFirst.mockImplementation(
        async ({ where }: any) =>
          [DRAFT].find((r) => matches(r, where)) ?? null,
      );
      prisma.resource_permissions.findMany.mockImplementation(
        async ({ where }: any) =>
          grants
            .filter((g) => matches(g, where))
            .map((g) => ({ resource_id: g.resource_id })),
      );
      prisma.resource_permissions.findFirst.mockImplementation(
        async ({ where }: any) => grants.find((g) => matches(g, where)) ?? null,
      );
    }

    const listed = async () => idsOf((await service.list('u1', 't1', {})).data);
    const usage = () =>
      service.logUsage('draft-a', { action: 'view' } as never, 'u1', 't1');

    it('opens the draft to a grantee still in the resource school', async () => {
      wire([grantRow({})], SCHOOL_A);
      expect(await listed()).toContain('draft-a');
      await expect(usage()).resolves.toBeUndefined();
    });

    it('stops opening it once the grantee moved to a sibling school', async () => {
      wire([grantRow({})], SCHOOL_B);
      expect(await listed()).not.toContain('draft-a');
      await expect(usage()).rejects.toBeInstanceOf(NotFoundException);
    });

    it('stops opening it when the grantee profile is no longer active', async () => {
      wire([grantRow({})], SCHOOL_A, 'suspended');
      expect(await listed()).not.toContain('draft-a');
      await expect(usage()).rejects.toBeInstanceOf(NotFoundException);
    });

    it('reads a user-less, role-less grant as tenant-wide', async () => {
      wire([grantRow({ user_id: null })], SCHOOL_B);
      expect(await listed()).toContain('draft-a');
      await expect(usage()).resolves.toBeUndefined();
    });

    it('does NOT read a role-addressed grant (role_id set, user_id null) as tenant-wide', async () => {
      wire([grantRow({ user_id: null, role_id: 'role-1' })], SCHOOL_A);
      expect(await listed()).not.toContain('draft-a');
      await expect(usage()).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('logUsage', () => {
    it('appends a usage log row scoped to the caller', async () => {
      wireData([]);
      prisma.resource_usage_logs.create.mockResolvedValue({ id: 'log1' });

      await service.logUsage('pub-1', { action: 'download' }, 'u1', 't1');

      expect(prisma.resource_usage_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 't1',
          resource_id: 'pub-1',
          user_id: 'u1',
          action: 'download',
        }),
      });
    });

    it('passes metadata and nulls a missing action', async () => {
      wireData([]);
      prisma.resource_usage_logs.create.mockResolvedValue({ id: 'log2' });

      await service.logUsage(
        'pub-1',
        { metadata: { ip: '1.2.3.4' } },
        'u1',
        't1',
      );

      const data = prisma.resource_usage_logs.create.mock.calls[0][0].data;
      expect(data.action).toBeNull();
      expect(data.metadata).toEqual({ ip: '1.2.3.4' });
    });

    it('throws 404 when the resource is not in the caller tenant', async () => {
      wireData([]);
      await expect(
        service.logUsage('other-tenant', {}, 'u1', 't1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.resource_usage_logs.create).not.toHaveBeenCalled();
    });

    // ---- F0919 regression: tenancy alone was treated as access ------------
    // STUDENT reaches this route, and logUsage only asserted tenant ownership,
    // so any caller could confirm and touch an unpublished draft by id.
    it("refuses usage against another author's unpublished draft (404, no log row)", async () => {
      wireData([]);

      await expect(
        service.logUsage('draft-other', { action: 'view' }, 'u1', 't1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.resource_usage_logs.create).not.toHaveBeenCalled();
    });

    it('allows usage on the caller’s own draft', async () => {
      wireData([]);
      prisma.resource_usage_logs.create.mockResolvedValue({ id: 'log3' });

      await service.logUsage('draft-mine', { action: 'view' }, 'u1', 't1');

      expect(prisma.resource_usage_logs.create).toHaveBeenCalledTimes(1);
    });

    it('allows usage on a draft the caller holds a live grant on', async () => {
      wireData();
      prisma.resource_usage_logs.create.mockResolvedValue({ id: 'log4' });

      await service.logUsage('draft-granted', { action: 'view' }, 'u1', 't1');

      expect(prisma.resource_usage_logs.create).toHaveBeenCalledTimes(1);
    });

    it('allows a library manager usage on any tenant draft', async () => {
      wireData([]);
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'school_admin' }]);
      prisma.resource_usage_logs.create.mockResolvedValue({ id: 'log5' });

      await service.logUsage('draft-other', { action: 'view' }, 'u1', 't1');

      expect(prisma.resource_usage_logs.create).toHaveBeenCalledTimes(1);
    });
  });
});
