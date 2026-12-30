import { NotFoundException } from '@nestjs/common';
import { isImmutableRef, loadCase } from './locale-policy-erasure.helper';

describe('locale policy erasure helpers', () => {
  it('recognises immutable history refs', () => {
    expect(isImmutableRef('primary:audit_history')).toBe(true);
    expect(isImmutableRef('primary:subject_records')).toBe(false);
  });

  it('loads a case under tenant and school, or answers not found', async () => {
    const row = { id: 'case-1' };
    const db = {
      privacy_rights_cases: { findFirst: jest.fn().mockResolvedValue(row) },
    };
    await expect(
      loadCase(db as never, 'tenant-test-1', 'org-test-1', 'case-1'),
    ).resolves.toBe(row);
    expect(db.privacy_rights_cases.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'case-1',
          tenant_id: 'tenant-test-1',
          organization_id: 'org-test-1',
        },
      }),
    );
    db.privacy_rights_cases.findFirst.mockResolvedValueOnce(null);
    await expect(
      loadCase(db as never, 'tenant-test-1', 'org-test-1', 'missing'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
