import { ErrorCode } from '../common/errors/error-codes';
import { assertNoOpenAppeal, loadScopedAppeal } from './grade-appeal.helper';

const actor = { tenantId: 'tenant-1', organizationId: 'org-1' };

describe('grade appeal reads', () => {
  it('answers not found outside the school', async () => {
    const db = {
      grade_appeals: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      loadScopedAppeal(db as never, actor as never, 'appeal-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.GRADE_APPEAL_NOT_FOUND,
    });
  });

  it('refuses a second open appeal for the same published version', async () => {
    const db = {
      grade_appeals: {
        findFirst: jest.fn().mockResolvedValue({ id: 'open-1' }),
      },
    };
    await expect(
      assertNoOpenAppeal(db as never, actor as never, 'version-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.GRADE_INVALID_TRANSITION,
    });
  });
});
