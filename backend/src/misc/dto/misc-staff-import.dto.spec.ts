import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  StaffImportAssignClassTeacherDto,
  StaffImportProfileDto,
  StaffImportStaffRecordDto,
} from './misc-staff-import.dto';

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

describe('StaffImportAssignClassTeacherDto', () => {
  const uuid = '11111111-1111-4111-8111-111111111111';

  it('accepts exact section and teacher UUIDs', async () => {
    const errors = await validate(
      plainToInstance(StaffImportAssignClassTeacherDto, {
        classSectionId: uuid,
        teacherId: uuid,
      }),
    );
    expect(errors).toHaveLength(0);
  });

  it('rejects the legacy ambiguous className-only payload', async () => {
    const errors = await validate(
      plainToInstance(StaffImportAssignClassTeacherDto, {
        className: '1A',
        teacherId: uuid,
      }),
    );
    expect(errors).not.toHaveLength(0);
    expect(errors.some((error) => error.property === 'classSectionId')).toBe(
      true,
    );
  });
});

describe('StaffImportStaffRecordDto.department column contract', () => {
  async function departmentErrors(length: number) {
    return (
      await validate(
        plainToInstance(StaffImportStaffRecordDto, {
          department: 'x'.repeat(length),
        }),
      )
    ).filter((error) => error.property === 'department');
  }

  // INV-CONTRACT-007: both import create/update branches write staff.department
  // VARCHAR(50); validate the boundary before either Prisma write is attempted.
  it('accepts 50 department characters and rejects 51', async () => {
    expect(await departmentErrors(50)).toHaveLength(0);
    expect((await departmentErrors(51))[0]?.constraints).toHaveProperty(
      'maxLength',
    );
  });
});
