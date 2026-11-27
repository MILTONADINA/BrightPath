import { ForbiddenException } from '@nestjs/common';
import { assertAttendanceRecordMutable } from './attendance-record-authz.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';

// Round-16 regression: object-level authz on PATCH/DELETE /attendance/records/:id.
// Before this guard a plain teacher could falsify or hard-delete ANOTHER class's
// official attendance tenant-wide (firing false parent absence alerts). The
// record must be in the caller's tenant, and a plain teacher may only mutate a
// record for a class ASSIGNED to them (same assertCanMarkClass gate as marking).
describe('assertAttendanceRecordMutable', () => {
  const makePrisma = (
    record: { id: string; class_id: string | null } | null,
    section: { class_teacher_id: string | null } | null = null,
    subjectAssignment: { id: string } | null = null,
  ) =>
    ({
      // FR-016: the register carries its class's school leaf.
      attendance_records: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            record ? { ...record, organization_id: 'org-1' } : null,
          ),
      },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([
          { role: 'teacher', organization_id: null },
          { role: 'admin', organization_id: null },
        ]),
      },
      staff: {
        findFirst: jest
          .fn()
          .mockResolvedValue(section ? { id: 'staff-homeroom-tag' } : null),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          class_teacher_id: section ? 'staff-homeroom-tag' : null,
          organization_id: 'org-1',
        }),
      },
      class_sections: {
        findMany: jest.fn().mockResolvedValue(section ? [section] : []),
      },
      class_subjects: {
        findFirst: jest.fn().mockResolvedValue(subjectAssignment),
      },
    }) as unknown as PrismaService;

  it('throws RESOURCE_NOT_FOUND when the record is outside the tenant', async () => {
    const prisma = makePrisma(null);
    await expect(
      assertAttendanceRecordMutable(prisma, 'r1', 't1', 'u1', ['teacher']),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      assertAttendanceRecordMutable(prisma, 'r1', 't1', 'u1', ['teacher']),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
  });

  it('throws Forbidden when a plain teacher is not assigned to the record’s class', async () => {
    // record exists in tenant, but the teacher owns no section and teaches none
    const prisma = makePrisma({ id: 'r1', class_id: 'c1' }, null, null);
    await expect(
      assertAttendanceRecordMutable(prisma, 'r1', 't1', 'other-teacher', [
        'teacher',
      ]),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows the homeroom (class_teacher) of the record’s class', async () => {
    const prisma = makePrisma(
      { id: 'r1', class_id: 'c1' },
      {
        class_teacher_id: 'staff-homeroom-tag',
      },
    );
    await expect(
      assertAttendanceRecordMutable(prisma, 'r1', 't1', 'u1', ['teacher']),
    ).resolves.toBeUndefined();
  });

  it('allows a privileged role without the class-assignment check', async () => {
    const prisma = makePrisma({ id: 'r1', class_id: 'c1' }, null, null);
    await expect(
      assertAttendanceRecordMutable(prisma, 'r1', 't1', 'admin-user', [
        'admin',
      ]),
    ).resolves.toBeUndefined();
  });
});
