import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { buildStaffUpdateData } from '../staff-update.helper';
import { UpdateStaffDto } from './update-staff.dto';

describe('UpdateStaffDto salary contract', () => {
  it('accepts and preserves an exact Decimal(15,2) string', async () => {
    const dto = plainToInstance(UpdateStaffDto, { salary: '85000.25' });
    expect(await validate(dto)).toHaveLength(0);
    expect((buildStaffUpdateData(dto) as { salary?: unknown }).salary).toBe(
      '85000.25',
    );
  });

  it.each([85000.25, '85000.2', '-1.00', '10000000000000.00'])(
    'rejects a non-canonical salary %p',
    async (salary) => {
      const errors = await validate(
        plainToInstance(UpdateStaffDto, { salary }),
      );
      expect(errors.some((error) => error.property === 'salary')).toBe(true);
    },
  );
});
