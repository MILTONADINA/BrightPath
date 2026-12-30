// Feature 62 anchor imports (FR-016 BP-TERTIARY-FACULTY-VERSION-001; D3).
import type { PrismaService as Prisma62 } from '../prisma/prisma.service';
import * as t62 from './university-tertiary.spec-fixture';
import { UniversityFacultyVersionsService as FacultyVersions62 } from './university-faculty-versions.service';
import { tertiaryIntentDigest as digest62 } from './university-structure-versions.helper';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityStructurePagesService } from './university-structure-pages.service';

describe('UniversityStructurePagesService W010', () => {
  it('exposes a 101st faculty through continuation metadata', async () => {
    const faculties = Array.from({ length: 101 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      faculty_name: `Faculty Tagged ${index + 1}`,
      faculty_code: `F${index + 1}`,
      is_active: true,
      dean_id: null,
      description: null,
      established_year: null,
      created_at: new Date('2026-08-17T00:00:00.000Z'),
      updated_at: new Date('2026-08-17T00:00:00.000Z'),
      staff: null,
    }));
    const prisma = {
      faculties: {
        findMany: jest.fn().mockResolvedValue(faculties),
        count: jest.fn().mockResolvedValue(101),
      },
    } as unknown as PrismaService;
    const service = new UniversityStructurePagesService(prisma);

    const page = await service.faculties('tenant-tagged', { limit: 100 });

    expect(page.items).toHaveLength(100);
    expect(page.items[0]?.name).toBe('Faculty Tagged 1');
    expect(page.pageInfo).toEqual({
      hasMore: true,
      nextCursor: faculties[99].id,
      total: 101,
    });
  });

  it('exposes a 101st department through continuation metadata', async () => {
    const departments = Array.from({ length: 101 }, (_, index) => ({
      id: `10000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      name: `Department Tagged ${index + 1}`,
      code: `D${index + 1}`,
      description: null,
      faculty_id: 'faculty-tagged',
      chair_id: null,
      is_active: true,
      created_at: new Date('2026-08-17T00:00:00.000Z'),
      updated_at: new Date('2026-08-17T00:00:00.000Z'),
      faculties: { faculty_name: 'Faculty Tagged' },
      users_academic_departments_chair_idTousers: null,
    }));
    const prisma = {
      academic_departments: {
        findMany: jest.fn().mockResolvedValue(departments),
        count: jest.fn().mockResolvedValue(101),
      },
    } as unknown as PrismaService;
    const service = new UniversityStructurePagesService(prisma);

    const page = await service.departments('tenant-tagged', { limit: 100 });

    expect(page.items).toHaveLength(100);
    expect(page.items[0]?.faculty).toEqual({ name: 'Faculty Tagged' });
    expect(page.pageInfo).toEqual({
      hasMore: true,
      nextCursor: departments[99].id,
      total: 101,
    });
  });

  it('preserves a complete one-row faculty page', async () => {
    const row = {
      id: '00000000-0000-4000-8000-000000000777',
      faculty_name: 'Only Tagged Faculty',
      faculty_code: 'ONLY',
      is_active: true,
      dean_id: null,
      description: null,
      established_year: null,
      created_at: new Date('2026-08-17T00:00:00.000Z'),
      updated_at: new Date('2026-08-17T00:00:00.000Z'),
      staff: null,
    };
    const prisma = {
      faculties: {
        findMany: jest.fn().mockResolvedValue([row]),
        count: jest.fn().mockResolvedValue(1),
      },
    } as unknown as PrismaService;
    const service = new UniversityStructurePagesService(prisma);

    const page = await service.faculties('tenant-tagged', {});

    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.id).toBe(row.id);
    expect(page.pageInfo).toEqual({
      hasMore: false,
      nextCursor: null,
      total: 1,
    });
  });
});

// Spec: features/feature-62-institution-model.md FR-016
// (BP-TERTIARY-FACULTY-VERSION-001), Test Coverage Map row D3.
// Written, not run (owner order 2026-11-10).
describe('BP-TERTIARY-FACULTY-VERSION-001', () => {
  it('BP-TERTIARY-FACULTY-VERSION-AC-001: Faculty drafts are idempotent, versioned and grant nothing', async () => {
    const ctx = t62.tertiaryContext([t62.SCHOOL_A]);
    const prisma = t62.tertiaryPrisma();
    prisma.faculties.findFirst.mockResolvedValue({
      id: t62.FACULTY,
      organization_id: t62.SCHOOL_A,
    });
    prisma.faculty_versions.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve(
          t62.facultyVersionRow({
            ...data,
            id: t62.intent(9100 + (data.version_no as number)),
          }),
        ),
    );
    const service = new FacultyVersions62(
      prisma as unknown as Prisma62,
      t62.allowAllGrants(),
    );

    // Versioned: v1 has the stable faculty identity inside its own leaf.
    const v1 = await service.createDraft(ctx, t62.FACULTY, {
      intent_id: t62.intent(1),
      faculty_name: 'Faculty of Science',
      faculty_code: 'sci',
    });
    expect(prisma.faculty_versions.create).toHaveBeenLastCalledWith({
      data: expect.objectContaining({
        tenant_id: t62.TENANT,
        organization_id: t62.SCHOOL_A,
        stable_id: t62.FACULTY,
        version_no: 1,
        supersedes_id: null,
      }),
    });
    expect(v1).toMatchObject({
      version_no: 1,
      publication_state: 'draft',
      authority_effect: 'none',
    });

    // Grants nothing: no dean, role or grant field; the legacy row is untouched.
    const data = prisma.faculty_versions.create.mock.calls[0][0].data;
    expect(
      Object.keys(data).filter((k) => /dean|grant|role|permission/i.test(k)),
    ).toEqual([]);
    expect(prisma.faculties.update).not.toHaveBeenCalled();

    // Idempotent: a retry after response loss returns the same draft, no write.
    const content = {
      stable_id: t62.FACULTY,
      base_version_id: null,
      faculty_name: 'Faculty of Science',
      faculty_code: 'SCI',
      description: null,
    };
    const digest = digest62(
      'faculty_version.create',
      {
        tenantId: t62.TENANT,
        organizationId: t62.SCHOOL_A,
        actorId: t62.ACTOR,
        operation: 'faculty_version.create',
      },
      content,
    );
    prisma.faculty_versions.create.mockClear();
    prisma.faculty_versions.findFirst.mockResolvedValueOnce(
      t62.facultyVersionRow({ id: t62.intent(9101), intent_digest: digest }),
    );
    await expect(
      service.createDraft(ctx, t62.FACULTY, {
        intent_id: t62.intent(1),
        faculty_name: 'Faculty of Science',
        faculty_code: 'sci',
      }),
    ).resolves.toMatchObject({ id: t62.intent(9101) });
    expect(prisma.faculty_versions.create).not.toHaveBeenCalled();

    // A stale base is a version conflict before any write.
    prisma.faculty_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: t62.intent(9102), version_no: 2 });
    await t62.expectCode(
      service.createDraft(ctx, t62.FACULTY, {
        intent_id: t62.intent(2),
        base_version_id: t62.intent(9101),
        faculty_name: 'Faculty of Sciences',
        faculty_code: 'SCI',
      }),
      'TERTIARY.VERSION.CONFLICT',
    );
    expect(prisma.faculty_versions.create).not.toHaveBeenCalled();
  });
});
