import { EventsService } from './events.service';
import { NotificationDeliveryService } from '../notifications/notification-delivery.service';
import { MessagesService } from '../communication/messages.service';
import { AttendanceMarkService } from '../attendance/attendance-mark.service';
import { GradesCrudService } from '../grades/grades-crud.service';

function streamedTypes(
  events: EventsService,
  client: string,
  user: string,
  tenant: string,
) {
  const received: Array<{ type: string; payload: Record<string, unknown> }> =
    [];
  events
    .subscribe(client, user, tenant, `${client}-jwt-session`)
    .subscribe((event) => received.push(JSON.parse(event.data)));
  return received;
}

describe('W008 production mutations publish to the SSE stream', () => {
  it('streams a delivered notification only to its tenant recipient', async () => {
    const events = new EventsService();
    const intended = streamedTypes(
      events,
      'notification-ok',
      'recipient-W008',
      'tenant-W008',
    );
    const wrongUser = streamedTypes(
      events,
      'notification-wrong-user',
      'other-W008',
      'tenant-W008',
    );
    const wrongTenant = streamedTypes(
      events,
      'notification-wrong-tenant',
      'recipient-W008',
      'other-tenant-W008',
    );
    const prisma: any = {
      notifications: {
        create: jest.fn().mockResolvedValue({
          id: 'notification-W008',
          created_at: new Date('2026-08-17T00:00:00.000Z'),
        }),
        update: jest.fn().mockResolvedValue({ id: 'notification-W008' }),
      },
    };
    const delivery = new NotificationDeliveryService(
      prisma,
      {} as any,
      { sendPushNotification: jest.fn().mockResolvedValue(undefined) } as any,
      events,
    );

    await delivery.sendNotification(
      {
        tenantId: 'tenant-W008',
        userId: 'recipient-W008',
        title: 'Notification producer W008',
        message: 'Committed notification W008',
        type: 'info',
        channels: ['push'],
      },
      null,
      new Set(),
    );

    expect(intended).not.toHaveLength(0);
    expect(intended[0]).toMatchObject({
      type: 'new_notification',
      payload: { id: 'notification-W008' },
    });
    expect(wrongUser).toHaveLength(0);
    expect(wrongTenant).toHaveLength(0);
  });

  it('streams a committed message to each intended recipient only', async () => {
    const events = new EventsService();
    const intended = streamedTypes(
      events,
      'message-ok',
      'recipient-W008',
      'tenant-W008',
    );
    const wrongUser = streamedTypes(
      events,
      'message-wrong',
      'other-W008',
      'tenant-W008',
    );
    const prisma: any = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-W008' }),
        findMany: jest.fn().mockResolvedValue([{ id: 'recipient-W008' }]),
      },
      messages: {
        create: jest.fn().mockResolvedValue({
          id: 'message-W008',
          subject: 'Message producer W008',
        }),
      },
      message_recipients: {
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    prisma.$transaction = jest.fn(async (work: (tx: any) => unknown) =>
      work(prisma),
    );
    const messages = new MessagesService(prisma, {} as any, {} as any, events);

    await messages.create(
      {
        subject: 'Message producer W008',
        body: 'Committed message W008',
        recipients: ['recipient-W008'],
      } as any,
      'sender-W008',
    );

    expect(intended).not.toHaveLength(0);
    expect(intended[0]).toMatchObject({
      type: 'new_message',
      payload: { id: 'message-W008', senderId: 'sender-W008' },
    });
    expect(wrongUser).toHaveLength(0);
  });

  it('streams committed attendance only inside the mutation tenant', async () => {
    const events = new EventsService();
    const intended = streamedTypes(
      events,
      'attendance-ok',
      'viewer-W008',
      'tenant-W008',
    );
    const wrongTenant = streamedTypes(
      events,
      'attendance-wrong',
      'viewer-W008',
      'other-tenant-W008',
    );
    const prisma: any = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-W008' }),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          class_teacher_id: null,
          organization_id: 'org-W008',
        }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: 'org-W008' }]),
      },
      // R113-37: markBulkAttendance rejects a day that is future on the
      // TENANT's calendar, so it resolves the tenant's IANA zone first. The
      // date below is in the past, so the guard passes.
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      // commitBulkAttendance resolves { record, results, newlyAbsentStudentIds }
      // — the third key drives the guardian absence fan-out and is always an
      // array (empty for a non-'absent' status, as marked below).
      $transaction: jest.fn().mockResolvedValue({
        record: { id: 'attendance-W008' },
        results: [{ id: 'entry-W008' }],
        newlyAbsentStudentIds: [],
      }),
    };
    const attendance = new AttendanceMarkService(
      prisma,
      { notifyAbsence: jest.fn() } as any,
      {
        validateStudentEnrollments: jest.fn().mockResolvedValue(undefined),
      } as any,
      { log: jest.fn() } as any,
      events,
    );

    await attendance.markBulkAttendance(
      'marker-W008',
      'class-W008',
      new Date('2026-08-17T00:00:00.000Z'),
      ['student-W008'],
      'present',
      ['admin'],
    );

    expect(intended).not.toHaveLength(0);
    expect(intended[0]).toMatchObject({
      type: 'attendance_update',
      payload: { recordId: 'attendance-W008', studentCount: 1 },
    });
    expect(wrongTenant).toHaveLength(0);
  });

  it('streams a published grade only to the acting user in its tenant', async () => {
    const events = new EventsService();
    const intended = streamedTypes(
      events,
      'grade-ok',
      'publisher-W008',
      'tenant-W008',
    );
    const wrongUser = streamedTypes(
      events,
      'grade-wrong',
      'other-W008',
      'tenant-W008',
    );
    const grade = {
      id: 'grade-W008',
      tenant_id: 'tenant-W008',
      student_id: 'student-W008',
      assessment_id: 'assessment-W008',
    };
    const prisma: any = {
      grades: {
        findFirst: jest.fn().mockResolvedValue(grade),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const grades = new GradesCrudService(
      prisma,
      { log: jest.fn() } as any,
      {} as any,
      {} as any,
      events,
    );

    await grades.publish('grade-W008', 'tenant-W008', 'publisher-W008');

    expect(intended).not.toHaveLength(0);
    expect(intended[0]).toMatchObject({
      type: 'grade_posted',
      payload: { id: 'grade-W008', studentId: 'student-W008' },
    });
    expect(wrongUser).toHaveLength(0);
  });
});
