import { BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { updateUnreleasedAssessment } from './assessment-edit-cas';

/**
 * Authorization runs on a snapshot read some time before the write. Pinning the
 * write to only (id, tenant, status) left a real window: an admin reassigning a
 * DRAFT assessment to another class/subject leaves the status untouched, so a
 * teacher's in-flight edit still matched and mutated an assessment they no
 * longer manage — and both requests reported success.
 */
describe('updateUnreleasedAssessment', () => {
  const ID = 'assess-1';
  const TENANT = 'tenant-1';
  const AUTHORIZED = { class_section_id: 'class-X', subject_id: 'subject-X' };

  const makePrisma = (updated: unknown[], current?: unknown) =>
    ({
      assessments: {
        updateManyAndReturn: jest.fn().mockResolvedValue(updated),
        findFirst: jest.fn().mockResolvedValue(current ?? null),
      },
    }) as unknown as PrismaService;

  const whereOf = (prisma: PrismaService) =>
    (prisma.assessments.updateManyAndReturn as unknown as jest.Mock).mock
      .calls[0][0].where;

  it('binds the update to the class and subject authorization inspected', async () => {
    const prisma = makePrisma([{ id: ID }]);

    await updateUnreleasedAssessment(
      prisma,
      ID,
      TENANT,
      { name: 'Renamed' },
      AUTHORIZED,
    );

    expect(whereOf(prisma)).toMatchObject({
      id: ID,
      tenant_id: TENANT,
      class_section_id: 'class-X',
      subject_id: 'subject-X',
    });
  });

  it('REGRESSION: a reassignment mid-edit fails the write instead of mutating the moved assessment', async () => {
    // updateManyAndReturn matches nothing because the row moved to class-Y.
    const prisma = makePrisma([], {
      class_section_id: 'class-Y',
      subject_id: 'subject-Y',
    });

    await expect(
      updateUnreleasedAssessment(
        prisma,
        ID,
        TENANT,
        { name: 'Renamed' },
        AUTHORIZED,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('tells the teacher the real cause — reassigned, not "released"', async () => {
    const prisma = makePrisma([], {
      class_section_id: 'class-Y',
      subject_id: 'subject-X',
    });

    await expect(
      updateUnreleasedAssessment(prisma, ID, TENANT, {}, AUTHORIZED),
    ).rejects.toThrow(/reassigned to a different class or subject/i);
  });

  it('still reports "released or verified" when THAT is the real cause', async () => {
    // Scope is unchanged, so the miss must be attributed to the status guard.
    const prisma = makePrisma([], { ...AUTHORIZED });

    await expect(
      updateUnreleasedAssessment(prisma, ID, TENANT, {}, AUTHORIZED),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  // ── PRESERVATION: the guard must not block legitimate edits ──

  it('PRESERVATION: an in-scope edit still succeeds', async () => {
    const prisma = makePrisma([{ id: ID, name: 'Renamed' }]);

    await expect(
      updateUnreleasedAssessment(
        prisma,
        ID,
        TENANT,
        { name: 'Renamed' },
        AUTHORIZED,
      ),
    ).resolves.toMatchObject({ id: ID });
    // No disambiguation query on the success path.
    expect(prisma.assessments.findFirst).not.toHaveBeenCalled();
  });

  it('PRESERVATION: a legitimately null-scoped assessment still matches', async () => {
    // An assessment with no section/subject yet must remain editable by a
    // caller authorized against exactly that null scope.
    const prisma = makePrisma([{ id: ID }]);

    await updateUnreleasedAssessment(
      prisma,
      ID,
      TENANT,
      {},
      {
        class_section_id: null,
        subject_id: null,
      },
    );

    expect(whereOf(prisma)).toMatchObject({
      class_section_id: null,
      subject_id: null,
    });
  });

  it('PRESERVATION: callers that pass no scope keep the original behaviour', async () => {
    const prisma = makePrisma([{ id: ID }]);

    await updateUnreleasedAssessment(prisma, ID, TENANT, { name: 'x' });

    const where = whereOf(prisma);
    expect(where).not.toHaveProperty('class_section_id');
    expect(where).not.toHaveProperty('subject_id');
    // Status guard is unconditional and must survive.
    expect(where.OR).toEqual([
      { status: null },
      { status: { notIn: ['released', 'verified'] } },
    ]);
  });

  it('PRESERVATION: the released/verified guard is never weakened by the new predicate', async () => {
    const prisma = makePrisma([{ id: ID }]);
    await updateUnreleasedAssessment(prisma, ID, TENANT, {}, AUTHORIZED);
    expect(whereOf(prisma).OR).toEqual([
      { status: null },
      { status: { notIn: ['released', 'verified'] } },
    ]);
  });
});
