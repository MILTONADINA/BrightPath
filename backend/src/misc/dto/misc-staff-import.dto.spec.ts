import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { StaffImportProfileDto } from './misc-staff-import.dto';

describe('StaffImportProfileDto role', () => {
  const input = {
    full_name: 'Imported Staff',
    email: 'imported@example.test',
  };

  it('accepts a canonical staff role', async () => {
    const errors = await validate(
      plainToInstance(StaffImportProfileDto, {
        ...input,
        role: 'lab_technician',
      }),
    );
    expect(errors).toHaveLength(0);
  });

  it('rejects a non-staff or invented role', async () => {
    for (const role of ['student', 'invented-import-role']) {
      const errors = await validate(
        plainToInstance(StaffImportProfileDto, { ...input, role }),
      );
      expect(errors).not.toHaveLength(0);
      expect(errors.some((error) => error.property === 'role')).toBe(true);
    }
  });
});
