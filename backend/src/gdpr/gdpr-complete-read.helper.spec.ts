import { PayloadTooLargeException } from '@nestjs/common';
import { readCompleteGdprRows } from './gdpr-complete-read.helper';

describe('readCompleteGdprRows', () => {
  it('INV-TRUTH-006 shares one fail-closed budget across GDPR categories', async () => {
    const findPage = jest.fn().mockResolvedValue([{ id: 'next-category-row' }]);

    await expect(
      readCompleteGdprRows(findPage, { rows: 200_000 }),
    ).rejects.toThrow(PayloadTooLargeException);
    expect(findPage).toHaveBeenCalledTimes(1);
  });
});
