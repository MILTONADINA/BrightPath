import { AttendanceSessionsService } from './attendance-sessions.service';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from './attendance-capture-grant.spec-helper';

// Class authorization is not under test: the mark gate reports the class's
// school leaf (FR-016). Its own suites cover the role logic.
jest.mock('./attendance-class-ownership.helper', () => ({
  ...jest.requireActual('./attendance-class-ownership.helper'),
  resolveAuthorizedAttendanceClassOrganization: jest
    .fn()
    .mockResolvedValue('org-a'),
}));

const TENANT = 'tenant-1';
const DAY = new Date('2026-03-20T00:00:00Z');

function sessionPrisma() {
  return {
    // FR-002: the capture grant is read before the section lookup.
    ...captureGrantStore(ANY_TEACHER_CAPTURE),
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    class_sections: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'sec-1',
        name: 'Stream A',
        class_id: 'class-1',
      }),
    },
    classes: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'class-1', organization_id: 'org-a' }),
    },
    attendance_records: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'rec-existing',
        date: DAY,
        created_at: new Date('2026-03-20T07:00:00Z'),
        marked_by: 'teacher-1',
        attendance_entries: [],
      }),
      create: jest.fn(),
    },
  };
}

describe('INV-TENANCY-001 FR-016 attendance session lookup carries the school leaf', () => {
  it('INV-TENANCY-001 FR-016: the existing-session lookup predicates tenant_id AND the resolved organization_id', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-03-20T10:00:00Z'));
    try {
      const prisma = sessionPrisma();
      const service = new AttendanceSessionsService(prisma as never);
      await service.createSession('teacher-1', 'sec-1', '2026-03-20', [
        'teacher',
      ]);
      expect(prisma.attendance_records.findFirst).toHaveBeenCalledTimes(1);
      const [{ where }] = prisma.attendance_records.findFirst.mock.calls[0];
      // Strict own-key equality: an omitted organization_id is a failure, not
      // an "undefined matches missing" pass.
      expect(Object.keys(where).sort()).toEqual([
        'class_id',
        'date',
        'organization_id',
        'tenant_id',
      ]);
      expect(where).toStrictEqual({
        tenant_id: TENANT,
        organization_id: 'org-a',
        class_id: 'class-1',
        date: DAY,
      });
      expect(prisma.attendance_records.create).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});
