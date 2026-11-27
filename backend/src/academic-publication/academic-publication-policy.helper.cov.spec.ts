import { ErrorCode } from '../common/errors/error-codes';
import {
  assertStageEnabled,
  loadSignedAcademicPolicy,
  requiredText,
} from './academic-publication-policy.helper';

describe('academic publication policy edges', () => {
  it('refuses work when the school has no signed policy', async () => {
    const db = {
      academic_publication_policies: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    await expect(
      loadSignedAcademicPolicy(
        db as never,
        { tenantId: 'tenant-1', organizationId: 'org-1' } as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ACADEMIC_POLICY_NOT_SIGNED });
  });

  it('refuses a stage the policy does not contain', () => {
    expect(() => assertStageEnabled(false, 'moderation')).toThrow(
      expect.objectContaining({ code: ErrorCode.GRADE_STAGE_DISABLED }),
    );
  });

  it('refuses a whitespace-only required text', () => {
    expect(() => requiredText('   ', 'reason')).toThrow(
      expect.objectContaining({ code: ErrorCode.VALIDATION_FIELD_REQUIRED }),
    );
    expect(requiredText(' reviewed ', 'reason')).toBe('reviewed');
  });
});
