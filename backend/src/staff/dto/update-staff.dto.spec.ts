import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { buildStaffUpdateData } from '../staff-update.helper';
import { UpdateStaffDto } from './update-staff.dto';
import {
  type ActiveReleaseProfile,
  bindStaffV1ProfileSource,
  STAFF_ACCOUNT_CORE_FIELDS,
  STAFF_ACCOUNT_DATA_CLASS,
} from '../staff-v1-data-class.helper';

// Feature 17 FR-017: under the fail-closed V1 floor these fields are rejected
// (covered by the FR-017 specs). This spec checks the salary format rules
// under a signed profile whose staff_account row admits them.
beforeAll(() => {
  bindStaffV1ProfileSource(
    () =>
      ({
        signed: true,
        dataClasses: [
          {
            data_class: STAFF_ACCOUNT_DATA_CLASS,
            admitted_fields: [...STAFF_ACCOUNT_CORE_FIELDS, 'compensation'],
          },
        ],
      }) as ActiveReleaseProfile,
  );
});
afterAll(() => bindStaffV1ProfileSource(null));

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
