import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { LmsMaterialPublicationService } from './lms-material-publication.service';
import { currentStaffAuthorityVersion } from './lms-staff-authority.helper';

const TENANT = 't1';
const SCHOOL = 'school-a';
const AUTHOR = 'author-1';
const REVIEWER = 'reviewer-1';
const INTENT = '11111111-1111-4111-8111-111111111111';
const TEACHER_ROWS = [{ role: 'teacher', organization_id: SCHOOL }];
const ADMIN_ROWS = [{ role: 'admin', organization_id: SCHOOL }];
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

let AUTHORITY: string | null = null;
beforeAll(async () => {
  AUTHORITY = await authorityOf(TEACHER_ROWS, SCHOOL);
});

const POLICY = {
  id: 'policy-1',
  categories: ['notes'],
  locales: ['en'],
  description_min_chars: 0,
  description_max_chars: 100,
  review_separation_required: true,
};

function material(over: Record<string, unknown> = {}) {
  return {
    id: 'm1',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    course_id: 'c1',
    class_id: null,
    subject_id: null,
    uploaded_by: AUTHOR,
    uploader_assignment_version: AUTHORITY,
    publication_state: 'draft',
    publication_version_no: 1,
    ...over,
  };
}

function build(row: Record<string, unknown> | null = material()) {
  const prisma: any = {
    course_materials: {
      findFirst: jest.fn().mockResolvedValue(row),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    lms_content_policies: { findFirst: jest.fn().mockResolvedValue(POLICY) },
    lms_material_publication_versions: {
      create: jest.fn().mockResolvedValue({}),
      findFirst: jest.fn(),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    user_roles: {
      findMany: jest.fn(({ where }: any) =>
        Promise.resolve(where.user_id === REVIEWER ? ADMIN_ROWS : TEACHER_ROWS),
      ),
    },
  };
  prisma.$transaction = jest.fn((fn: any) => fn(prisma));
  return { prisma, service: new LmsMaterialPublicationService(prisma) };
}

const actor = (
  userId: string,
  rows = userId === REVIEWER ? ADMIN_ROWS : TEACHER_ROWS,
) => ({
  tenantId: TENANT,
  userId,
  roleRows: rows,
});
const dto = (base_version: number, extra = {}) => ({
  base_version,
  intent_id: INTENT,
  ...extra,
});

describe('LmsMaterialPublicationService', () => {
  it('FR-009 / US-66.5: a current scoped uploader creates a draft, a required review follows, and only then does publication create an immutable audience version', async () => {
    const { prisma, service } = build();
    await expect(
      service.transition(actor(REVIEWER), 'm1', 'review', dto(1)),
    ).resolves.toEqual({ id: 'm1', state: 'reviewed', version_no: 2 });
    expect(
      prisma.lms_material_publication_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      material_id: 'm1',
      version_no: 2,
      base_version_no: 1,
      state: 'reviewed',
      actor_id: REVIEWER,
      audience_rule_version: 1,
      audience_anchor: { course_id: 'c1', class_id: null, subject_id: null },
      intent_id: INTENT,
    });

    const published = build(
      material({ publication_state: 'reviewed', publication_version_no: 2 }),
    );
    await expect(
      published.service.transition(actor(AUTHOR), 'm1', 'publish', dto(2)),
    ).resolves.toEqual({ id: 'm1', state: 'published', version_no: 3 });
    expect(published.prisma.course_materials.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'm1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        publication_state: 'reviewed',
        publication_version_no: 2,
      },
      data: expect.objectContaining({
        publication_state: 'published',
        publication_version_no: 3,
        visibility: 'students_only',
      }),
    });
  });

  it('FR-009: a draft cannot be published without a review', async () => {
    const { prisma, service } = build();
    await expect(
      service.transition(actor(AUTHOR), 'm1', 'publish', dto(1)),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.VERSION_CONFLICT' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-009: where the school requires it, the author cannot review their own draft', async () => {
    const { prisma, service } = build(material({ uploaded_by: REVIEWER }));
    prisma.user_roles.findMany.mockResolvedValue(ADMIN_ROWS);
    prisma.course_materials.findFirst.mockResolvedValue(
      material({
        uploaded_by: REVIEWER,
        uploader_assignment_version: await authorityOf(ADMIN_ROWS, SCHOOL),
      }),
    );
    await expect(
      service.transition(actor(REVIEWER), 'm1', 'review', dto(1)),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.PUBLICATION_DENIED' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-009: a creator whose staff assignment went stale cannot advance a draft to published', async () => {
    const { prisma, service } = build(
      material({ publication_state: 'reviewed', publication_version_no: 2 }),
    );
    // the author lost the teacher role since the draft was stamped
    prisma.user_roles.findMany.mockImplementation(({ where }: any) =>
      Promise.resolve(where.user_id === AUTHOR ? [] : ADMIN_ROWS),
    );
    await expect(
      service.transition(actor(AUTHOR), 'm1', 'publish', dto(2)),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.PUBLICATION_DENIED' },
    });
    expect(prisma.course_materials.updateMany).not.toHaveBeenCalled();
    expect(
      prisma.lms_material_publication_versions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-009: a changed (not just removed) staff authority is also stale', async () => {
    const { prisma, service } = build(
      material({ publication_state: 'reviewed', publication_version_no: 2 }),
    );
    prisma.user_roles.findMany.mockImplementation(({ where }: any) =>
      Promise.resolve(
        where.user_id === AUTHOR
          ? [...TEACHER_ROWS, { role: 'hod', organization_id: SCHOOL }]
          : ADMIN_ROWS,
      ),
    );
    await expect(
      service.transition(actor(AUTHOR), 'm1', 'publish', dto(2)),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.PUBLICATION_DENIED' },
    });
  });

  it('FR-009: a stale base version, or losing the compare-and-set, is a 409 and writes nothing', async () => {
    const stale = build();
    await expect(
      stale.service.transition(actor(REVIEWER), 'm1', 'review', dto(0)),
    ).rejects.toMatchObject({ status: 409 });
    expect(stale.prisma.$transaction).not.toHaveBeenCalled();

    const raced = build();
    raced.prisma.course_materials.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      raced.service.transition(actor(REVIEWER), 'm1', 'review', dto(1)),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.VERSION_CONFLICT' },
    });
    expect(
      raced.prisma.lms_material_publication_versions.create,
    ).not.toHaveBeenCalled();
  });

  it('US-66.5: withdrawal moves a published material to withdrawn and appends a version (V1 history is kept)', async () => {
    const { prisma, service } = build(
      material({ publication_state: 'published', publication_version_no: 3 }),
    );
    await expect(
      service.transition(
        actor(AUTHOR),
        'm1',
        'withdraw',
        dto(3, { reason: 'wrong class' }),
      ),
    ).resolves.toEqual({ id: 'm1', state: 'withdrawn', version_no: 4 });
    expect(
      prisma.course_materials.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      publication_state: 'withdrawn',
      visibility: 'draft',
    });
    expect(
      prisma.lms_material_publication_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      version_no: 4,
      state: 'withdrawn',
      reason: 'wrong class',
    });
    // no code path updates or deletes a version row
    expect(Object.keys(prisma.lms_material_publication_versions)).toEqual([
      'create',
      'findFirst',
    ]);
  });

  it('FR-009: withdraw then republish is a NEW version through review, never an edit of V1', async () => {
    const { prisma, service } = build(
      material({ publication_state: 'withdrawn', publication_version_no: 4 }),
    );
    await expect(
      service.transition(actor(REVIEWER), 'm1', 'review', dto(4)),
    ).resolves.toEqual({ id: 'm1', state: 'reviewed', version_no: 5 });
    expect(
      prisma.lms_material_publication_versions.create.mock.calls[0][0].data
        .version_no,
    ).toBe(5);
  });

  it('FR-009: the state change, version row and audit fact commit in one transaction; an audit failure rolls the transition back (fail closed)', async () => {
    const { prisma, service } = build();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    await service.transition(actor(REVIEWER), 'm1', 'review', dto(1));
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        user_id: REVIEWER,
        action: 'LMS_MATERIAL_REVIEWED',
        resource_id: 'm1',
        school_id: SCHOOL,
        changes: { state: 'reviewed', version_no: 2 },
      }),
    });

    const failing = build();
    failing.prisma.audit_logs.create.mockRejectedValue(new Error('audit down'));
    await expect(
      failing.service.transition(actor(REVIEWER), 'm1', 'review', dto(1)),
    ).rejects.toThrow('audit down');
  });

  it('US-66.5: a foreign-tenant or foreign-school material answers 404 and nothing is written', async () => {
    const { prisma, service } = build(null);
    await expect(
      service.transition(actor(REVIEWER), 'nope', 'review', dto(1)),
    ).rejects.toMatchObject({ status: 404 });
    const otherSchool = build(material({ organization_id: 'school-b' }));
    await expect(
      otherSchool.service.transition(actor(REVIEWER), 'm1', 'review', dto(1)),
    ).rejects.toMatchObject({ status: 404 });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(otherSchool.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-009: a teacher cannot review (the review capability is separate), and a non-owner teacher cannot publish', async () => {
    const reviewAsTeacher = build();
    await expect(
      reviewAsTeacher.service.transition(
        actor('other-teacher'),
        'm1',
        'review',
        dto(1),
      ),
    ).rejects.toMatchObject({ status: 404 });
    const publishAsOther = build(
      material({ publication_state: 'reviewed', publication_version_no: 2 }),
    );
    await expect(
      publishAsOther.service.transition(
        actor('other-teacher'),
        'm1',
        'publish',
        dto(2),
      ),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('FR-009: without a signed content policy no transition is possible', async () => {
    const { prisma, service } = build();
    prisma.lms_content_policies.findFirst.mockResolvedValue(null);
    await expect(
      service.transition(actor(REVIEWER), 'm1', 'review', dto(1)),
    ).rejects.toMatchObject({
      response: { code: 'LMS.CONTENT_POLICY.NOT_CONFIGURED' },
    });
  });

  it('FR-009: a retried intent returns the original outcome; the same intent on a different request is a coded conflict', async () => {
    const replay = () =>
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      });
    const { prisma, service } = build();
    prisma.$transaction.mockRejectedValue(replay());
    prisma.lms_material_publication_versions.findFirst.mockResolvedValue({
      material_id: 'm1',
      state: 'reviewed',
      actor_id: REVIEWER,
      base_version_no: 1,
      version_no: 2,
    });
    await expect(
      service.transition(actor(REVIEWER), 'm1', 'review', dto(1)),
    ).resolves.toEqual({ id: 'm1', state: 'reviewed', version_no: 2 });

    prisma.lms_material_publication_versions.findFirst.mockResolvedValue({
      material_id: 'other-material',
      state: 'reviewed',
      actor_id: REVIEWER,
      base_version_no: 1,
      version_no: 2,
    });
    await expect(
      service.transition(actor(REVIEWER), 'm1', 'review', dto(1)),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('BP-BLUEPRINT-0633-AC-001: Withdraw material or revoke audience membership after publication', async () => {
    const { prisma, service } = build(
      material({ publication_state: 'published', publication_version_no: 3 }),
    );
    await service.transition(actor(AUTHOR), 'm1', 'withdraw', dto(3));
    expect(
      prisma.lms_material_publication_versions.create.mock.calls[0][0].data
        .state,
    ).toBe('withdrawn');
  });
});
