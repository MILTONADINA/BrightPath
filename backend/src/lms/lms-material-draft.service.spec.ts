import { LmsMaterialDraftService } from './lms-material-draft.service';
import { currentStaffAuthorityVersion } from './lms-staff-authority.helper';

const SCHOOL = 'school-a';
const TEACHER = [{ role: 'teacher', organization_id: SCHOOL }];
const ADMIN = [{ role: 'admin', organization_id: SCHOOL }];

/** The authority digest the service computes for a role set (read through the real helper). */
async function authorityOf(
  rows: readonly { role: string; organization_id: string | null }[],
  school: string,
): Promise<string | null> {
  const reader: any = {
    user_roles: { findMany: jest.fn().mockResolvedValue(rows) },
  };
  return currentStaffAuthorityVersion(
    reader,
    't-authority',
    'u-authority',
    school,
  );
}
const POLICY = {
  id: 'p1',
  categories: ['notes', 'worksheet'],
  locales: ['en'],
  description_min_chars: 0,
  description_max_chars: 20,
  review_separation_required: true,
};

function row(over: Record<string, unknown> = {}) {
  return {
    id: 'm1',
    tenant_id: 't1',
    organization_id: SCHOOL,
    uploaded_by: 'author',
    title: 'Fractions',
    category: 'notes',
    description: null,
    description_locale: null,
    uploader_assignment_version: 'sa1:old',
    publication_state: 'draft',
    publication_version_no: 1,
    ...over,
  };
}

function build(material: Record<string, unknown> | null = row()) {
  const prisma: any = {
    course_materials: {
      findFirst: jest.fn().mockResolvedValue(material),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    lms_content_policies: { findFirst: jest.fn().mockResolvedValue(POLICY) },
    lms_material_publication_versions: { findMany: jest.fn() },
    user_roles: { findMany: jest.fn().mockResolvedValue(TEACHER) },
  };
  return { prisma, service: new LmsMaterialDraftService(prisma) };
}

const author = { tenantId: 't1', userId: 'author', roleRows: TEACHER };

describe('LmsMaterialDraftService', () => {
  it('FR-009: only a draft can be edited; reviewed, published and withdrawn versions are immutable (409)', async () => {
    for (const state of ['reviewed', 'published', 'withdrawn']) {
      const { prisma, service } = build(row({ publication_state: state }));
      await expect(
        service.editDraft(author, 'm1', { base_version: 1, title: 'x' }),
      ).rejects.toMatchObject({
        status: 409,
        response: { code: 'LMS.MATERIAL.PUBLISHED_IMMUTABLE' },
      });
      expect(prisma.course_materials.updateMany).not.toHaveBeenCalled();
    }
  });

  it('FR-009: a stale base version, or losing the compare-and-set, is a version conflict', async () => {
    const { service } = build();
    await expect(
      service.editDraft(author, 'm1', { base_version: 0, title: 'x' }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.VERSION_CONFLICT' },
    });

    const raced = build();
    raced.prisma.course_materials.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      raced.service.editDraft(author, 'm1', { base_version: 1, title: 'x' }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.VERSION_CONFLICT' },
    });
  });

  it('FR-006: an edit is validated against the school policy (category, bound, inert text)', async () => {
    const { prisma, service } = build();
    await expect(
      service.editDraft(author, 'm1', { base_version: 1, category: 'misc' }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.METADATA_INVALID' },
    });
    await expect(
      service.editDraft(author, 'm1', {
        base_version: 1,
        description: 'x'.repeat(21),
        description_locale: 'en',
      }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.METADATA_INVALID' },
    });
    await expect(
      service.editDraft(author, 'm1', { base_version: 1, title: '<b>x</b>' }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.METADATA_INVALID' },
    });
    expect(prisma.course_materials.updateMany).not.toHaveBeenCalled();
  });

  it('FR-009: the author re-confirming a draft re-stamps their current staff authority; another editor does not', async () => {
    const mine = build();
    await mine.service.editDraft(author, 'm1', {
      base_version: 1,
      title: 'New',
    });
    expect(mine.prisma.course_materials.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'm1',
        tenant_id: 't1',
        organization_id: SCHOOL,
        publication_state: 'draft',
        publication_version_no: 1,
      },
      data: expect.objectContaining({
        title: 'New',
        uploader_assignment_version: await authorityOf(TEACHER, SCHOOL),
      }),
    });

    const theirs = build();
    theirs.prisma.user_roles.findMany.mockResolvedValue(ADMIN);
    await theirs.service.editDraft(
      { tenantId: 't1', userId: 'admin-1', roleRows: ADMIN },
      'm1',
      { base_version: 1, title: 'Edited' },
    );
    expect(
      theirs.prisma.course_materials.updateMany.mock.calls[0][0].data
        .uploader_assignment_version,
    ).toBe('sa1:old');
  });

  it('FR-009: an author who has lost all authoring authority cannot even re-confirm a draft', async () => {
    const { prisma, service } = build();
    prisma.user_roles.findMany.mockResolvedValue([]);
    await expect(
      service.editDraft(author, 'm1', { base_version: 1, title: 'x' }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.PUBLICATION_DENIED' },
    });
  });

  it('US-66.5: the version history is keyset paged (<= 100), newest first, tenant and school scoped', async () => {
    const { prisma, service } = build();
    const rows = Array.from({ length: 3 }, (_, i) => ({
      version_no: 3 - i,
      state: 'published',
      actor_id: 'author',
      actor_authority_version: 'sa1:x',
      audience_rule_version: 1,
      reason: 'r',
      created_at: new Date('2026-01-01T00:00:00Z'),
    }));
    prisma.lms_material_publication_versions.findMany.mockResolvedValue(rows);
    const page = await service.listVersions(author, 'm1', {
      limit: 2,
      after: 9,
    });
    expect(
      prisma.lms_material_publication_versions.findMany,
    ).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        organization_id: SCHOOL,
        material_id: 'm1',
        version_no: { lt: 9 },
      },
      orderBy: { version_no: 'desc' },
      take: 3,
    });
    expect(page).toMatchObject({ limit: 2, hasMore: true, nextCursor: 2 });
    expect(page.data.map((d) => d.version_no)).toEqual([3, 2]);

    await service.listVersions(author, 'm1', { limit: 100 });
    expect(
      prisma.lms_material_publication_versions.findMany.mock.calls[1][0].take,
    ).toBe(101);
    prisma.lms_material_publication_versions.findMany.mockResolvedValue([]);
    await expect(service.listVersions(author, 'm1', {})).resolves.toMatchObject(
      {
        limit: 25,
        hasMore: false,
        nextCursor: null,
      },
    );
  });

  it('US-66.5: the history of a foreign-tenant or foreign-school material answers 404', async () => {
    const { prisma, service } = build(null);
    await expect(service.listVersions(author, 'm1', {})).rejects.toMatchObject({
      status: 404,
    });
    expect(
      prisma.lms_material_publication_versions.findMany,
    ).not.toHaveBeenCalled();
    const otherSchool = build(row({ organization_id: 'school-b' }));
    await expect(
      otherSchool.service.listVersions(author, 'm1', {}),
    ).rejects.toMatchObject({ status: 404 });
  });
});
