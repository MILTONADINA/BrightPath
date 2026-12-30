/**
 * Feature 16 FR-020. An appeal does not name the complaint behind it, so the
 * reviewer must hold appeal_reviewer on every complaint linked to the staff
 * member's decisions. A reviewer of complaint B alone must not resolve an
 * appeal that may concern complaint A.
 */
import { requireAppealReviewerWhenCaseLinked } from './employment-case-effect.helper';
import { requireCurrentCaseRole } from './employment-case-role.guard';

jest.mock('./employment-case-role.guard', () => ({
  requireCurrentCaseRole: jest.fn(),
}));
const roleCheck = requireCurrentCaseRole as jest.Mock;

const tx = (complaints: string[]) =>
  ({
    employment_decisions: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          complaints.map((complaint_id) => ({ complaint_id })),
        ),
    },
  }) as never;

describe('FR-020 appeal reviewer holds a role on every linked complaint', () => {
  beforeEach(() => roleCheck.mockReset());

  it('FR-020 denies a reviewer who holds the role only on the newer complaint', async () => {
    roleCheck.mockImplementation(async (_tx, _scope, complaintId: string) => {
      if (complaintId === 'complaint-A')
        throw new Error('EMPLOYMENT.CASE_ROLE.REQUIRED');
    });
    await expect(
      requireAppealReviewerWhenCaseLinked(
        tx(['complaint-B', 'complaint-A']),
        't',
        'o',
        's',
        'reviewer',
      ),
    ).rejects.toThrow('EMPLOYMENT.CASE_ROLE.REQUIRED');
    expect(roleCheck.mock.calls.map((c) => c[2])).toEqual([
      'complaint-B',
      'complaint-A',
    ]);
  });

  it('FR-020 admits a reviewer who holds the role on every linked complaint', async () => {
    roleCheck.mockResolvedValue(undefined);
    await requireAppealReviewerWhenCaseLinked(
      tx(['complaint-A', 'complaint-B']),
      't',
      'o',
      's',
      'reviewer',
    );
    expect(roleCheck).toHaveBeenCalledTimes(2);
    expect(roleCheck.mock.calls.every((c) => c[4] === 'appeal_reviewer')).toBe(
      true,
    );
  });

  it('FR-020 leaves an appeal with no linked complaint on the independent-reviewer rule', async () => {
    await requireAppealReviewerWhenCaseLinked(
      tx([]),
      't',
      'o',
      's',
      'reviewer',
    );
    expect(roleCheck).not.toHaveBeenCalled();
  });
});
