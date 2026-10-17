import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { attendanceClassReadWhere } from '../attendance/attendance-read-scope.helper';
import { assertStudentGradeAccess } from '../grades/grades-read-authorization.helper';
import {
  authorizedEventRows,
  loadEventFeedRoleRows,
} from './event-feed-authorization.helper';
import type { EventFeedRow } from './event-feed.types';

jest.mock('../attendance/attendance-read-scope.helper', () => ({
  attendanceClassReadWhere: jest.fn(),
}));
jest.mock('../grades/grades-read-authorization.helper', () => ({
  assertStudentGradeAccess: jest.fn(),
}));

const principal = { tenantId: 'tenant-1', userId: 'user-1' };
const roles = [{ role: 'admin', organization_id: null }];

function event(overrides: Partial<EventFeedRow> = {}): EventFeedRow {
  return {
    cursor: 1n,
    id: 'event-1',
    tenant_id: principal.tenantId,
    organization_id: null,
    user_id: principal.userId,
    event_type: 'new_notification',
    entity_type: 'notification',
    entity_id: 'entity-1',
    payload: {},
    created_at: new Date('2026-09-04T00:00:00.000Z'),
    ...overrides,
  };
}

function db() {
  const delegate = () => ({ findFirst: jest.fn() });
  return {
    user_roles: { findMany: jest.fn() },
    notifications: delegate(),
    message_recipients: delegate(),
    conversation_messages: delegate(),
    conversation_participants: delegate(),
    attendance_records: delegate(),
    classes: delegate(),
    staff: delegate(),
    grades: delegate(),
  };
}

describe('event feed live authorization', () => {
  beforeEach(() => jest.clearAllMocks());

  it('loads only recognized current role rows and fails closed without one', async () => {
    const prisma = db();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
      { role: 'not-a-role', organization_id: 'org-1' },
    ]);
    await expect(
      loadEventFeedRoleRows(prisma as unknown as PrismaService, principal),
    ).resolves.toEqual([{ role: 'admin', organization_id: null }]);
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: principal.tenantId, user_id: principal.userId },
      }),
    );

    prisma.user_roles.findMany.mockResolvedValue([]);
    await expect(
      loadEventFeedRoleRows(prisma as unknown as PrismaService, principal),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects structurally foreign, mistyped, and unknown events before entity reads', async () => {
    const prisma = db();
    const rows = [
      event({ tenant_id: 'tenant-2' }),
      event({ user_id: 'user-2' }),
      event({ organization_id: 'org-2' }),
      event({ event_type: 'invented' }),
      event({ entity_type: 'invented' }),
    ];
    await expect(
      authorizedEventRows(
        prisma as unknown as PrismaService,
        principal,
        [{ role: 'teacher', organization_id: 'org-1' }],
        rows,
      ),
    ).resolves.toEqual([]);
    expect(prisma.notifications.findFirst).not.toHaveBeenCalled();
  });

  it.each([
    ['notification', 'notifications'],
    ['message', 'message_recipients'],
    ['conversation_message', 'conversation_messages'],
    ['conversation', 'conversation_participants'],
  ] as const)(
    'revalidates current %s access',
    async (entityType, delegateName) => {
      const prisma = db();
      prisma[delegateName].findFirst.mockResolvedValue({ id: 'visible' });
      const candidate = event({ entity_type: entityType });
      await expect(
        authorizedEventRows(
          prisma as unknown as PrismaService,
          principal,
          roles,
          [candidate],
        ),
      ).resolves.toEqual([candidate]);

      prisma[delegateName].findFirst.mockResolvedValue(null);
      await expect(
        authorizedEventRows(
          prisma as unknown as PrismaService,
          principal,
          roles,
          [candidate],
        ),
      ).resolves.toEqual([]);
    },
  );

  it('revalidates attendance class scope and organization', async () => {
    const prisma = db();
    prisma.attendance_records.findFirst.mockResolvedValue({
      class_id: 'class-1',
    });
    prisma.classes.findFirst.mockResolvedValue({ id: 'class-1' });
    jest.mocked(attendanceClassReadWhere).mockResolvedValue({
      tenant_id: principal.tenantId,
    });
    const candidate = event({
      entity_type: 'attendance_record',
      event_type: 'attendance_update',
      organization_id: 'org-1',
    });

    await expect(
      authorizedEventRows(
        prisma as unknown as PrismaService,
        principal,
        [{ role: 'teacher', organization_id: 'org-1' }],
        [candidate],
      ),
    ).resolves.toEqual([candidate]);
    expect(prisma.classes.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: principal.tenantId,
        id: 'class-1',
        organization_id: 'org-1',
      },
      select: { id: true },
    });

    prisma.attendance_records.findFirst.mockResolvedValue(null);
    await expect(
      authorizedEventRows(
        prisma as unknown as PrismaService,
        principal,
        roles,
        [candidate],
      ),
    ).resolves.toEqual([]);
  });

  it('revalidates grade access and converts expected denials to omission', async () => {
    const prisma = db();
    prisma.grades.findFirst.mockResolvedValue({ student_id: 'student-1' });
    const candidate = event({
      entity_type: 'grade',
      event_type: 'grade_posted',
    });
    jest.mocked(assertStudentGradeAccess).mockResolvedValue(undefined);
    await expect(
      authorizedEventRows(
        prisma as unknown as PrismaService,
        principal,
        roles,
        [candidate],
      ),
    ).resolves.toEqual([candidate]);

    jest
      .mocked(assertStudentGradeAccess)
      .mockRejectedValue(new ForbiddenException());
    await expect(
      authorizedEventRows(
        prisma as unknown as PrismaService,
        principal,
        roles,
        [candidate],
      ),
    ).resolves.toEqual([]);

    jest
      .mocked(assertStudentGradeAccess)
      .mockRejectedValue(new Error('database'));
    await expect(
      authorizedEventRows(
        prisma as unknown as PrismaService,
        principal,
        roles,
        [candidate],
      ),
    ).rejects.toThrow('database');
  });
});
