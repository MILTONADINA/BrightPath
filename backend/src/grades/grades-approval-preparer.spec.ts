import { ConflictException, ForbiddenException } from '@nestjs/common';
import { predecessorsOf } from '../assessments/assessment-status-graph';
import { DomainException } from '../common/errors/domain.exception';
import { transitionAssessmentWithGradeLock } from './grades-assessment-transition.helper';
import { resolveAssessmentStatusPatch } from '../assessments/assessment-status-patch.helper';
import { GradesAssessmentsWorkflowService } from './grades-assessments-workflow.service';

// BP-GRADE-APPROVE-001 (feature-01 US-01.8, FR-008): approving or releasing an
// assessment is refused to the person who entered its grades, through any role
// they hold. Rejecting is not an approval. An independent reviewer may approve.
jest.mock('./grades-assessment-transition.helper', () => ({
  transitionAssessmentWithGradeLock: jest.fn(),
}));
jest.mock('./hod-department-guard', () => ({
  assertHodAuthorityAudited: jest.fn().mockResolvedValue(undefined),
  assertHodDepartmentAuthority: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../assessments/assessment-read.helper', () => ({
  assertAssessmentReadable: jest.fn().mockResolvedValue(undefined),
}));

const assessment = (over: Record<string, unknown> = {}) => ({
  id: 'a1',
  tenant_id: 't1',
  status: 'submitted',
  class_section_id: 'c1',
  subject_id: 's1',
  ...over,
});

function setup(opts: { entered?: boolean; found?: object | null } = {}) {
  const prisma = {
    assessments: {
      findFirst: jest
        .fn()
        .mockImplementation(async ({ where }) =>
          opts.found !== undefined
            ? opts.found
            : where.tenant_id === 't1'
              ? assessment()
              : null,
        ),
    },
    grades: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.entered ? { id: 'g1' } : null),
    },
  };
  const audit = { record: jest.fn(), log: jest.fn() };
  const service = new GradesAssessmentsWorkflowService(
    prisma as never,
    audit as never,
  );
  const transition = transitionAssessmentWithGradeLock as jest.Mock;
  transition.mockReset().mockResolvedValue({ count: 1 });
  return { service, prisma, transition };
}

const HOD_AND_EO = ['hod', 'exam_officer'];

describe('BP-GRADE-APPROVE-001 separation of duties on assessment approval (US-01.8)', () => {
  it('self-approval refused: the preparer of the grades cannot verify the assessment (HOD)', async () => {
    const { service, transition } = setup({ entered: true });

    await expect(
      service.verifyAssessmentAsHOD('a1', true, '', 'teacher1', 't1', ['hod']),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(transition).not.toHaveBeenCalled();
  });

  it('self-approval refused through another held role: the preparer holding HOD and exam-officer roles is still refused', async () => {
    const { service, transition } = setup({ entered: true });

    await expect(
      service.verifyAssessmentAsExamOfficer(
        'a1',
        true,
        '',
        'teacher1',
        't1',
        HOD_AND_EO,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.releaseGrades('a1', 't1', 'teacher1', HOD_AND_EO),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(transition).not.toHaveBeenCalled();
  });

  it('the preparer may still reject back to draft: rejection is not an approval', async () => {
    const { service, transition } = setup({ entered: true });

    await service.verifyAssessmentAsHOD('a1', false, '', 'teacher1', 't1', [
      'hod',
    ]);

    expect(transition).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: 'a1', tenantId: 't1', to: 'draft' }),
    );
  });

  it('an independent reviewer (no grade entered by them) approves: submitted to verified, CAS on the source state', async () => {
    const { service, transition } = setup({ entered: false });

    await service.verifyAssessmentAsHOD('a1', true, '', 'hod1', 't1', ['hod']);

    expect(transition).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        id: 'a1',
        tenantId: 't1',
        from: predecessorsOf('verified'),
        to: 'verified',
      }),
    );
  });

  it('duplicate approval collapses to one outcome: the source state no longer matches and the second approval is refused', async () => {
    const { service, transition } = setup({ entered: false });
    transition.mockRejectedValueOnce(
      new ConflictException('Assessment status changed concurrently'),
    );

    await expect(
      service.verifyAssessmentAsHOD('a1', true, '', 'hod1', 't1', ['hod']),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(predecessorsOf('verified')).not.toContain('verified');
  });

  it('the generic status path refuses the preparer too: verified via PATCH status is refused', async () => {
    const { service, transition } = setup({ entered: true });

    await expect(
      service.updateAssessmentStatus('a1', 't1', 'verified', {
        userId: 'teacher1',
        roles: ['hod'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(transition).not.toHaveBeenCalled();
  });

  it('second tenant: an assessment id from another tenant is not found and no grade is read', async () => {
    const { service, prisma, transition } = setup({ entered: true });

    await expect(
      service.verifyAssessmentAsHOD('a1', true, '', 'teacher1', 't2', ['hod']),
    ).rejects.toBeInstanceOf(DomainException);
    expect(prisma.assessments.findFirst).toHaveBeenCalledWith({
      where: { id: 'a1', tenant_id: 't2' },
    });
    expect(prisma.grades.findFirst).not.toHaveBeenCalled();
    expect(transition).not.toHaveBeenCalled();
  });

  it('preparer lookup is tenant- and assessment-scoped and ignores deleted grades', async () => {
    const { service, prisma } = setup({ entered: false });

    await service.verifyAssessmentAsHOD('a1', true, '', 'hod1', 't1', ['hod']);

    expect(prisma.grades.findFirst).toHaveBeenCalledWith({
      where: {
        assessment_id: 'a1',
        tenant_id: 't1',
        deleted_at: null,
        entered_by: 'hod1',
      },
      select: { id: true },
    });
  });

  it('error mapping: the refusal carries no grade or learner identifier', async () => {
    const { service } = setup({ entered: true });
    const error = await service
      .verifyAssessmentAsHOD('a1', true, '', 'teacher1', 't1', ['hod'])
      .catch((e: unknown) => e);

    expect(JSON.stringify(error)).not.toMatch(/g1|teacher1|a1/);
  });
});

describe('BP-GRADE-APPROVE-001 the assessments module generic status path refuses the preparer too', () => {
  const patch = (userId: string, status = 'verified') =>
    resolveAssessmentStatusPatch(
      {
        assessment: { findFirst: jest.fn() },
        grades: {
          findFirst: jest
            .fn()
            .mockResolvedValue(userId === 'teacher1' ? { id: 'g1' } : null),
        },
      } as never,
      {
        id: 'a1',
        tenantId: 't1',
        currentStatus: 'submitted',
        status,
        caller: { userId, roles: ['hod'] },
        effectiveRoles: ['hod'],
      },
    );

  it('the preparer of the grades cannot set status verified via the assessment PATCH', async () => {
    await expect(patch('teacher1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('an independent reviewer can set status verified via the same path', async () => {
    await expect(patch('hod1')).resolves.toMatchObject({ status: 'verified' });
  });
});
