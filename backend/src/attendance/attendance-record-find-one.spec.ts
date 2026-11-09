import { NotFoundException } from '@nestjs/common';
import { AttendanceRecordsService } from './attendance-records.service';
import { AuditService } from '../audit/audit.service';

// C1: GET /attendance/records/:id must answer 404 for a missing or
// out-of-scope record, not 200 with a null body.
describe('AttendanceRecordsService.findOneRecord', () => {
  const prisma = {
    attendance_records: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    staff: { findFirst: jest.fn() },
  };
  let service: AttendanceRecordsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AttendanceRecordsService(
      prisma as never,
      new AuditService(prisma as never),
    );
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    prisma.staff.findFirst.mockResolvedValue(null);
  });

  it('throws NotFoundException when the record is missing or out of scope', async () => {
    prisma.attendance_records.findFirst.mockResolvedValue(null);

    await expect(
      service.findOneRecord(
        '11111111-1111-4111-8111-111111111111',
        'tenant-a',
        'user-a',
        ['admin'],
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns the record when it is visible to the caller', async () => {
    const record = { id: 'rec-1', attendance_entries: [] };
    prisma.attendance_records.findFirst.mockResolvedValue(record);

    await expect(
      service.findOneRecord('rec-1', 'tenant-a', 'user-a', ['admin']),
    ).resolves.toEqual(record);
  });
});
