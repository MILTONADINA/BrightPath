import {
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { GradesCrudService } from './grades-crud.service';
import { GradesWorkflowController } from './grades-workflow.controller';

// BP-GRADE-PUBLISH-001 (feature-01 US-01.9, FR-009): publishing makes a grade
// visible, so its assessment must have passed review (verified or released).
// Draft, withdrawn and unreviewed assessments publish nothing; a batch with one
// unreviewed assessment is refused whole.

type Row = Record<string, unknown> & {
  id: string;
  tenant_id: string;
  assessment_id: string;
  deleted_at: Date | null;
  verified_at: Date | null;
  entered_by: string;
};

const grade = (over: Partial<Row> = {}): Row => ({
  id: 'g1',
  tenant_id: 't1',
  assessment_id: 'a1',
  deleted_at: null,
  verified_at: null,
  entered_by: 'teacher1',
  ...over,
});

const assessmentRow = (id: string, status: string, tenant = 't1') => ({
  id,
  tenant_id: tenant,
  status,
  deleted_at: null,
});

// Tenant- and deleted-aware fakes: they answer only what the real predicates match.
function fakeGrades(rows: Row[]) {
  const matches = (r: Row, where: Record<string, unknown>) =>
    (where.tenant_id === undefined || r.tenant_id === where.tenant_id) &&
    (where.deleted_at === undefined || r.deleted_at === where.deleted_at) &&
    (where.verified_at === undefined || r.verified_at === where.verified_at) &&
    (where.id === undefined ||
      (typeof where.id === 'string'
        ? r.id === where.id
        : (where.id as { in: string[] }).in.includes(r.id)));
  return {
    findFirst: jest.fn(
      async ({ where }) => rows.find((r) => matches(r, where)) ?? null,
    ),
    findMany: jest.fn(async ({ where }) =>
      rows.filter((r) => matches(r, where)),
    ),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
}

function setup(grades: Row[], assessments: ReturnType<typeof assessmentRow>[]) {
  const grade_ = fakeGrades(grades);
  const prisma = {
    grades: grade_,
    assessments: {
      findMany: jest.fn(async ({ where }) =>
        assessments.filter(
          (a) =>
            where.tenant_id === a.tenant_id &&
            (where.id.in as string[]).includes(a.id),
        ),
      ),
    },
  };
  const audit = { log: jest.fn(), record: jest.fn() };
  const service = new GradesCrudService(
    prisma as never,
    audit as never,
    {} as never,
    {} as never,
  );
  return { service, prisma, grades: grade_, audit };
}

describe('BP-GRADE-PUBLISH-001 publish only after assessment approval (US-01.9)', () => {
  it('refuses to publish an unverified grade whose assessment is still a draft (422, nothing published)', async () => {
    const { service, grades, audit } = setup(
      [grade()],
      [assessmentRow('a1', 'draft')],
    );

    await expect(
      service.publish('g1', 't1', 'principal1'),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(grades.updateMany).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('refuses an unverified grade whose assessment is submitted but not yet verified', async () => {
    const { service, grades } = setup(
      [grade()],
      [assessmentRow('a1', 'submitted')],
    );

    await expect(
      service.publish('g1', 't1', 'principal1'),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(grades.updateMany).not.toHaveBeenCalled();
  });

  it('publishes an unverified grade once its assessment is verified', async () => {
    const { service, grades } = setup(
      [grade()],
      [assessmentRow('a1', 'verified')],
    );

    await service.publish('g1', 't1', 'principal1');

    expect(grades.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'g1', verified_at: null }),
      }),
    );
  });

  it('a batch with one unreviewed assessment is refused whole: no grade in it is published', async () => {
    const { service, grades } = setup(
      [
        grade({ id: 'g1', assessment_id: 'a1' }),
        grade({ id: 'g2', assessment_id: 'a2' }),
      ],
      [assessmentRow('a1', 'verified'), assessmentRow('a2', 'draft')],
    );

    await expect(
      service.publishBulk(['g1', 'g2'], 't1', 'principal1'),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(grades.updateMany).not.toHaveBeenCalled();
  });

  it('second tenant: an assessment verified in another tenant does not approve this tenant grade', async () => {
    const { service, grades } = setup(
      [grade()],
      [assessmentRow('a1', 'verified', 't2')],
    );

    await expect(
      service.publishBulk(['g1'], 't1', 'principal1'),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(grades.updateMany).not.toHaveBeenCalled();
  });

  it('withdrawn or deleted grade: publish is refused as not found and nothing is written', async () => {
    const { service, grades } = setup(
      [grade({ deleted_at: new Date('2026-11-01T00:00:00Z') })],
      [assessmentRow('a1', 'verified')],
    );

    await expect(
      service.publish('g1', 't1', 'principal1'),
    ).rejects.toBeInstanceOf(DomainException);
    expect(grades.updateMany).not.toHaveBeenCalled();
  });

  it('second tenant: a grade id from another tenant is not found and is not published', async () => {
    const { service, grades } = setup(
      [grade()],
      [assessmentRow('a1', 'verified')],
    );

    await expect(
      service.publish('g1', 't2', 'principal1'),
    ).rejects.toBeInstanceOf(DomainException);
    expect(grades.updateMany).not.toHaveBeenCalled();
  });

  it('sibling school: the publish route refuses before the service runs when the caller holds no role in the grade school', async () => {
    const gradesService = { publish: jest.fn() };
    const ownership = {
      assertCanMutate: jest
        .fn()
        .mockRejectedValue(
          new ForbiddenException(
            'No role row authorizes this grade in its school',
          ),
        ),
    };
    const controller = new GradesWorkflowController(
      gradesService as never,
      ownership as never,
    );

    await expect(
      controller.publish('g1', {
        user: { sub: 'principal1', tenant_id: 't1' },
        authorizedRoles: ['principal'],
      } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(gradesService.publish).not.toHaveBeenCalled();
  });
});
