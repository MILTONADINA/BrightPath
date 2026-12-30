// Spec: features/feature-62-institution-model.md FR-016 (BP-TERTIARY-FACULTY-VERSION-001).
import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { UniversityFacultyVersionsService } from './university-faculty-versions.service';
import { DenyAllTertiaryCapabilityGrants } from './university-tertiary-ports';
import { tertiaryIntentDigest } from './university-structure-versions.helper';
import {
  ACTOR,
  FACULTY,
  SCHOOL_A,
  TENANT,
  allowAllGrants,
  expectCode,
  facultyVersionRow,
  intent,
  tertiaryContext,
  tertiaryPrisma,
} from './university-tertiary.spec-fixture';

const ctx = tertiaryContext([SCHOOL_A]);
const body = (overrides = {}) => ({
  intent_id: intent(1),
  faculty_name: 'Faculty of Science',
  faculty_code: 'sci',
  ...overrides,
});

function setup() {
  const prisma = tertiaryPrisma();
  prisma.faculties.findFirst.mockResolvedValue({
    id: FACULTY,
    organization_id: SCHOOL_A,
  });
  prisma.faculty_versions.create.mockImplementation(({ data }) =>
    Promise.resolve(
      facultyVersionRow({ ...data, id: intent(9100 + data.version_no) }),
    ),
  );
  const service = new UniversityFacultyVersionsService(
    prisma as unknown as PrismaService,
    allowAllGrants(),
  );
  return { prisma, service };
}

const digestFor = (content: Record<string, unknown>) =>
  tertiaryIntentDigest(
    'faculty_version.create',
    {
      tenantId: TENANT,
      organizationId: SCHOOL_A,
      actorId: ACTOR,
      operation: 'faculty_version.create',
    },
    content,
  );

describe('FR-016 faculty versions are immutable, ordered, idempotent and grant nothing', () => {
  it('creates version 1 with a stable identity inside the faculty leaf, and an audit row in the same transaction', async () => {
    const { prisma, service } = setup();
    const view = await service.createDraft(ctx, FACULTY, body());
    expect(prisma.faculty_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        stable_id: FACULTY,
        version_no: 1,
        supersedes_id: null,
        faculty_code: 'SCI',
      }),
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'faculty.version.created',
        school_id: SCHOOL_A,
      }),
    });
    expect(view).toMatchObject({
      stable_id: FACULTY,
      version_no: 1,
      publication_state: 'draft',
      authority_effect: 'none',
    });
  });

  it('a linked superseding draft names its exact base and gets the next ordered version', async () => {
    const { prisma, service } = setup();
    prisma.faculty_versions.findFirst
      .mockResolvedValueOnce(null) // intent replay
      .mockResolvedValueOnce({ id: intent(9101), version_no: 1 }); // head
    await service.createDraft(
      ctx,
      FACULTY,
      body({
        intent_id: intent(2),
        base_version_id: intent(9101),
        faculty_name: 'Faculty of Sciences',
      }),
    );
    expect(prisma.faculty_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version_no: 2,
        supersedes_id: intent(9101),
      }),
    });
  });

  it('a stale base answers 409 TERTIARY.VERSION.CONFLICT before any write', async () => {
    const { prisma, service } = setup();
    prisma.faculty_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: intent(9102), version_no: 2 });
    await expectCode(
      service.createDraft(
        ctx,
        FACULTY,
        body({ base_version_id: intent(9101) }),
      ),
      'TERTIARY.VERSION.CONFLICT',
    );
    expect(prisma.faculty_versions.create).not.toHaveBeenCalled();
  });

  it('a concurrent supersession that loses the unique race answers 409', async () => {
    const { prisma, service } = setup();
    prisma.faculty_versions.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expectCode(
      service.createDraft(ctx, FACULTY, body()),
      'TERTIARY.VERSION.CONFLICT',
    );
  });

  it('retry after response loss returns the same draft; the same intent with another body is refused', async () => {
    const { prisma, service } = setup();
    const content = {
      stable_id: FACULTY,
      base_version_id: null,
      faculty_name: 'Faculty of Science',
      faculty_code: 'SCI',
      description: null,
    };
    prisma.faculty_versions.findFirst.mockResolvedValue(
      facultyVersionRow({ intent_digest: digestFor(content) }),
    );
    await expect(
      service.createDraft(ctx, FACULTY, body()),
    ).resolves.toMatchObject({ id: intent(9001) });
    await expectCode(
      service.createDraft(ctx, FACULTY, body({ faculty_name: 'Other' })),
      'TERTIARY.INTENT.CONFLICT',
    );
    expect(prisma.faculty_versions.create).not.toHaveBeenCalled();
  });

  it('a rename never rewrites the legacy faculty, a programme reference or the dean', async () => {
    const { prisma, service } = setup();
    await service.createDraft(ctx, FACULTY, body({ faculty_name: 'Renamed' }));
    expect(prisma.faculties.update).not.toHaveBeenCalled();
    expect(prisma.academic_departments.update).not.toHaveBeenCalled();
    const data = prisma.faculty_versions.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('dean_id');
  });

  it('publication is a separate transition and only for the latest draft', async () => {
    const { prisma, service } = setup();
    prisma.faculty_versions.findFirst
      .mockResolvedValueOnce(facultyVersionRow({ id: intent(9101) }))
      .mockResolvedValueOnce({ id: intent(9102) });
    await expectCode(
      service.publish(ctx, FACULTY, intent(9101), { intent_id: intent(3) }),
      'TERTIARY.VERSION.CONFLICT',
    );

    prisma.faculty_versions.findFirst
      .mockResolvedValueOnce(facultyVersionRow({ id: intent(9102) }))
      .mockResolvedValueOnce({ id: intent(9102) });
    prisma.faculty_versions.findFirstOrThrow.mockResolvedValue(
      facultyVersionRow({
        id: intent(9102),
        publication_state: 'published',
        published_at: new Date(),
        published_by: ACTOR,
      }),
    );
    await expect(
      service.publish(ctx, FACULTY, intent(9102), { intent_id: intent(4) }),
    ).resolves.toMatchObject({ publication_state: 'published' });
    expect(prisma.faculty_versions.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: intent(9102),
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        publication_state: 'draft',
      }),
      data: expect.objectContaining({
        publication_state: 'published',
        published_by: ACTOR,
      }),
    });
  });

  it('without a capability grant (the default source) every operation is denied', async () => {
    const prisma = tertiaryPrisma();
    prisma.faculties.findFirst.mockResolvedValue({
      id: FACULTY,
      organization_id: SCHOOL_A,
    });
    const service = new UniversityFacultyVersionsService(
      prisma as unknown as PrismaService,
      new DenyAllTertiaryCapabilityGrants(),
    );
    await expect(
      service.createDraft(ctx, FACULTY, body()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.history(ctx, FACULTY, {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.faculty_versions.create).not.toHaveBeenCalled();
  });

  it('history is a bounded keyset page over version_no inside the leaf', async () => {
    const { prisma, service } = setup();
    await service.history(ctx, FACULTY, { limit: 500, cursor: '7' });
    expect(prisma.faculty_versions.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        stable_id: FACULTY,
        version_no: { lt: 7 },
      },
      orderBy: { version_no: 'desc' },
      take: 101,
    });
  });

  it('FR-002 FR-003 a new faculty version appends one chained MUTATION fact with ids only, and a failed fact fails the draft', async () => {
    const { prisma, service } = setup();
    await service.createDraft(ctx, FACULTY, body());
    const facts = prisma.audit_facts.create.mock.calls.map(
      ([arg]: [{ data: Record<string, unknown> }]) => arg.data,
    );
    expect(facts).toHaveLength(1);
    expect(facts[0]).toMatchObject({
      tenant_id: ctx.tenantId,
      organization_id: SCHOOL_A,
      fact_class: 'MUTATION',
      catalogue_operation_id: 'faculty.version.created',
      principal_type: 'USER',
    });
    expect(String(facts[0].target_ref)).toMatch(/:/);
    expect(facts[0]).not.toHaveProperty('changes');

    const down = setup();
    down.prisma.audit_facts.create.mockRejectedValueOnce(
      new Error('fact down'),
    );
    await expect(
      down.service.createDraft(ctx, FACULTY, body()),
    ).rejects.toMatchObject({ code: 'AUDIT.WRITE.FAILED' });
  });
});
