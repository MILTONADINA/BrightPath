import { ErrorCode } from '../common/errors/error-codes';
import {
  updateLmsAssignmentDraft,
  isModelAssignment,
} from './lms-assignment-update.helper';

jest.mock('../assignments/assignment-tenant-guard', () => ({
  assertAssignmentMutator: jest.fn(),
}));
jest.mock('../assessments/assessment-ownership', () => ({
  assertCallerCanMutateAssessment: jest.fn(),
}));
jest.mock('./lms-assignment-anchor.helper', () => ({
  parseLmsAssignmentAnchor: jest.fn(() => ({
    kind: 'class_subject',
    class_id: 'class-1',
    subject_id: 'subj-1',
  })),
  resolveLmsAssignmentAnchorScope: jest.fn(async () => ({
    effectiveRoles: ['teacher'],
    organizationId: 'org-1',
  })),
}));
jest.mock('./lms-assignment-mutable-fields.guard', () => ({
  assertNoMutablePolicyFields: jest.fn(),
}));
jest.mock('./lms-assignment-write-data.helper', () => ({
  mergeLmsAssignmentRefs: jest.fn((existing: object, dto: object) => ({
    ...existing,
    ...dto,
  })),
}));
jest.mock('./lms-creator-assignment-version.helper', () => ({
  resolveCreatorAssignmentVersion: jest.fn(async () => 4),
}));
jest.mock('./lms-assignment.helper', () => ({
  mapAssignment: jest.fn((row: { id: string }) => ({ id: row.id })),
}));
jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantInstant: jest.fn(
    async () => new Date('2026-03-01T06:00:00.000Z'),
  ),
}));

const existing = {
  id: 'asg-1',
  created_by: 'actor-1',
  course_id: null,
  course_offering_id: null,
  subject_id: 'subj-1',
  class_id: 'class-1',
  anchor_kind: 'class_subject',
  lifecycle_state: 'draft',
  assignment_version: 2,
};

describe('updateLmsAssignmentDraft', () => {
  it('treats only a non-legacy anchor as a model assignment', () => {
    expect(isModelAssignment({})).toBe(false);
    expect(isModelAssignment({ anchor_kind: 'legacy' })).toBe(false);
    expect(isModelAssignment({ anchor_kind: 'class_subject' })).toBe(true);
  });

  it('refuses a published row and a stale base version', async () => {
    const prisma = {
      lms_assignments: { updateMany: jest.fn(), findFirst: jest.fn() },
    };
    await expect(
      updateLmsAssignmentDraft(
        prisma as never,
        'tenant-1',
        'actor-1',
        { ...existing, lifecycle_state: 'published' },
        {} as never,
        [],
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ASSIGNMENT_PUBLISHED_IMMUTABLE });
    await expect(
      updateLmsAssignmentDraft(
        prisma as never,
        'tenant-1',
        'actor-1',
        existing,
        { base_version: 1 } as never,
        [],
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ASSIGNMENT_VERSION_CONFLICT });
  });

  it('writes the draft and conflicts when the compare-and-set loses', async () => {
    const prisma = {
      lms_assignments: {
        updateMany: jest
          .fn()
          .mockResolvedValueOnce({ count: 0 })
          .mockResolvedValueOnce({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ id: 'asg-1' }),
      },
    };
    await expect(
      updateLmsAssignmentDraft(
        prisma as never,
        'tenant-1',
        'actor-1',
        existing,
        { title: 'T', due_date: null } as never,
        [],
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ASSIGNMENT_VERSION_CONFLICT });
    await expect(
      updateLmsAssignmentDraft(
        prisma as never,
        'tenant-1',
        'actor-1',
        existing,
        {
          title: 'T',
          description: 'D',
          instructions: 'I',
          submission_format: 'text',
          max_score: '10',
          due_date: '2026-03-01T09:00',
        } as never,
        [],
      ),
    ).resolves.toEqual({ id: 'asg-1' });
    const missing = {
      lms_assignments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    await expect(
      updateLmsAssignmentDraft(
        missing as never,
        'tenant-1',
        'actor-1',
        existing,
        { title: 'T' } as never,
        [],
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ASSIGNMENT_VERSION_CONFLICT });
    expect(prisma.lms_assignments.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          id: 'asg-1',
          lifecycle_state: 'draft',
        }),
      }),
    );
  });
});
