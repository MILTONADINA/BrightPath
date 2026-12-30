/**
 * Feature 26 FR-007 (BP-EVENT-FEED-READ-001): a teacher holding only a grant
 * (no role label) catches up on the hints addressed to them and on attendance
 * hints of their own classes, and on nothing else. Prisma runs as
 * service_role, so the predicates evaluated here are the only isolation.
 */
import { ConfigService } from '@nestjs/config';
import * as grantReads from '../auth/role-grants/school-capability-grants.helper';
import { eventVisibilityWhere } from './event-feed-query.helper';
import { EventFeedCursorService } from './event-feed-cursor.service';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import {
  OTHER_TEACHER,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  TEACHER,
  TENANT_A,
  TENANT_B,
  seedAssignment,
  seedClass,
  seedLabel,
  seedSectionHomeroom,
  seedStaff,
  seedTeacherGrant,
  teacherRequest,
  teacherWorld,
  type RequestOver,
  type Row,
  type TeacherWorld,
} from '../attendance/teacher-grant-read.spec-helper';

async function world(): Promise<TeacherWorld> {
  const w = await teacherWorld();
  seedStaff(w);
  seedClass(w, { id: 'class-own' });
  seedAssignment(w, 'class-own', 'maths');
  seedClass(w, { id: 'class-other' });
  seedAssignment(w, 'class-other', 'maths', { teacher: OTHER_TEACHER });
  seedClass(w, { id: 'class-sibling', school: SCHOOL_A2 });
  seedAssignment(w, 'class-sibling', 'maths');
  seedClass(w, { id: 'class-foreign', tenant: TENANT_B, school: SCHOOL_B });
  seedAssignment(w, 'class-foreign', 'maths');
  return w;
}

function service(w: TeacherWorld) {
  return new EventsService(
    w.prisma,
    new EventFeedCursorService(
      new ConfigService({ SUPABASE_JWT_SECRET: 'cursor-test-key' }),
    ),
  );
}

function poll(w: TeacherWorld, after?: string, over: RequestOver = {}) {
  const controller = new EventsController(service(w));
  const req = teacherRequest(w, over);
  return controller.list({ after, limit: 50 }, req);
}

let cursor = 0n;

/** One durable hint; `entity` doubles as the delivered name in assertions. */
function publish(
  w: TeacherWorld,
  entityType: string,
  entity: string,
  over: Row = {},
): void {
  cursor += 1n;
  w.db.realtime_events.rows.push({
    cursor,
    id: `event-${entity}`,
    tenant_id: TENANT_A,
    organization_id: null,
    user_id: TEACHER,
    event_type:
      entityType === 'attendance_record'
        ? 'attendance_update'
        : entityType === 'grade'
          ? 'grade_posted'
          : entityType === 'notification'
            ? 'new_notification'
            : 'new_message',
    entity_type: entityType,
    entity_id: entity,
    payload: {},
    created_at: new Date(),
    expires_at: new Date(Date.now() + 3_600_000),
    ...over,
  });
}

/** A register hint of one class, filed untargeted under its school. */
function register(
  w: TeacherWorld,
  classId: string,
  school: string | null = SCHOOL_A,
  tenant = TENANT_A,
  to: string | null = null,
): void {
  const entity = `register-${classId}`;
  w.db.attendance_records.rows.push({
    id: entity,
    tenant_id: tenant,
    class_id: classId,
  });
  publish(w, 'attendance_record', entity, {
    tenant_id: tenant,
    organization_id: school,
    user_id: to,
  });
}

function publishAll(w: TeacherWorld): void {
  w.db.notifications.rows.push({
    id: 'mine',
    tenant_id: TENANT_A,
    recipient_id: TEACHER,
    deleted_at: null,
  });
  publish(w, 'notification', 'mine');
  publish(w, 'notification', 'somebody-elses', { user_id: OTHER_TEACHER });
  w.db.message_recipients.rows.push({
    tenant_id: TENANT_A,
    message_id: 'letter',
    recipient_id: TEACHER,
    deleted_at: null,
    messages: { tenant_id: TENANT_A },
  });
  publish(w, 'message', 'letter');
  publish(w, 'message', 'letter-no-longer-mine');
  register(w, 'class-own');
  register(w, 'class-other');
  register(w, 'class-sibling', SCHOOL_A2);
  register(w, 'class-foreign', SCHOOL_B, TENANT_B);
  w.db.grades.rows.push({
    id: 'mark',
    tenant_id: TENANT_A,
    student_id: 'student',
    deleted_at: null,
    verified_at: new Date(),
  });
  publish(w, 'grade', 'mark', { organization_id: SCHOOL_A });
}

async function delivered(w: TeacherWorld, over: RequestOver = {}) {
  const anchor = await poll(w, undefined, over);
  publishAll(w);
  const page = await poll(w, anchor.next_cursor, over);
  return page.events.map((event) => event.entity_id);
}

const NO_ACCESS = 'No active tenant role authorizes event access';

describe('FR-007 event feed for a grant-only teacher', () => {
  it('FR-007 delivers their own hints and their own classes only', async () => {
    const w = await world();
    seedTeacherGrant(w);
    await expect(delivered(w)).resolves.toEqual([
      'mine',
      'letter',
      'register-class-own',
    ]);
  });

  async function catchUp(w: TeacherWorld, publishHints: () => void) {
    const anchor = await poll(w);
    publishHints();
    const page = await poll(w, anchor.next_cursor);
    return page.events.map((event) => event.entity_id);
  }

  it('FR-007 delivers no hint addressed to somebody else, even of their class', async () => {
    const w = await world();
    seedTeacherGrant(w);
    await expect(
      catchUp(w, () =>
        register(w, 'class-own', SCHOOL_A, TENANT_A, OTHER_TEACHER),
      ),
    ).resolves.toEqual([]);
  });

  it.each([
    ['in a school outside the grant', TENANT_A, SCHOOL_A2],
    ['of another tenant', TENANT_B, SCHOOL_A],
  ])(
    'FR-007 delivers no unfiled register hint of a section class %s',
    async (_name, tenant, school) => {
      const w = await world();
      seedTeacherGrant(w);
      seedClass(w, { id: 'class-elsewhere', tenant, school });
      w.db.class_sections.rows.push({
        id: 'section-elsewhere',
        class_id: 'class-elsewhere',
        tenant_id: TENANT_A,
        class_teacher_id: seedStaff(w),
      });
      await expect(
        catchUp(w, () => register(w, 'class-elsewhere', null)),
      ).resolves.toEqual([]);
    },
  );

  it('FR-007 never queries the grant feed tenant-wide', () => {
    const reader = {
      tenantId: TENANT_A,
      userId: TEACHER,
      teacherSchools: [SCHOOL_A],
    };
    expect(eventVisibilityWhere(reader, [])).toEqual({
      OR: [
        { user_id: TEACHER },
        {
          user_id: null,
          OR: [
            { organization_id: null },
            { organization_id: { in: [SCHOOL_A] } },
          ],
        },
      ],
    });
  });

  it('FR-007 another role holding the duty would still not open the feed', async () => {
    const w = await world();
    const grants = jest
      .spyOn(grantReads, 'schoolCapabilityGrants')
      .mockResolvedValueOnce([
        {
          role: 'school_administrator',
          organizationId: SCHOOL_A,
          capability: 'BP-ATTENDANCE-CAPTURE-001',
        },
      ]);
    await expect(poll(w)).rejects.toThrow(NO_ACCESS);
    expect(grants).toHaveBeenCalledTimes(1);
    grants.mockRestore();
  });

  it('FR-007 delivers no register hint once the assignment has ended', async () => {
    const w = await world();
    for (const row of w.db.class_subjects.rows)
      row.effective_to = new Date('2020-01-01T00:00:00Z');
    seedTeacherGrant(w);
    await expect(delivered(w)).resolves.toEqual(['mine', 'letter']);
  });

  it('FR-007 a grant in the sibling school reaches only that school', async () => {
    const w = await world();
    seedTeacherGrant(w, { organization_id: SCHOOL_A2 });
    await expect(delivered(w)).resolves.toEqual([
      'mine',
      'letter',
      'register-class-sibling',
    ]);
  });

  it('FR-007 a caller with no label and no grant is refused', async () => {
    const w = await world();
    await expect(poll(w)).rejects.toThrow(NO_ACCESS);
  });

  it.each([
    ['revoked', { status: 'REVOKED' }],
    ['another tenant', { tenant_id: TENANT_B }],
    ['a non-teacher', { role: 'school_administrator' }],
  ])('FR-007 a grant that is %s admits nothing', async (_name, over) => {
    const w = await world();
    seedTeacherGrant(w, over);
    await expect(poll(w)).rejects.toThrow(NO_ACCESS);
  });

  it('FR-009 a grant revoked between polls denies the next poll', async () => {
    const w = await world();
    const grant = seedTeacherGrant(w);
    const anchor = await poll(w);
    w.db.access_grant_revocations.rows.push({
      id: 'revocation',
      tenant_id: TENANT_A,
      grant_id: grant.id,
    });
    await expect(poll(w, anchor.next_cursor)).rejects.toThrow(NO_ACCESS);
  });

  it('FR-007 an impersonated request is refused and reads no grant', async () => {
    const w = await world();
    seedTeacherGrant(w);
    await expect(poll(w, undefined, { impersonated: true })).rejects.toThrow(
      NO_ACCESS,
    );
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('INV-TRUTH-001 a failed role read surfaces and is not replaced by the grant', async () => {
    const w = await world();
    seedTeacherGrant(w);
    w.db.user_roles.findMany.mockRejectedValue(
      new Error('role read unavailable'),
    );
    await expect(poll(w)).rejects.toThrow('role read unavailable');
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('INV-TRUTH-001 a failed grant read surfaces, never as a refusal', async () => {
    const w = await world();
    seedTeacherGrant(w);
    w.db.access_grants.findMany.mockRejectedValue(
      new Error('grant read unavailable'),
    );
    await expect(poll(w)).rejects.toThrow('grant read unavailable');
  });

  it('FR-007 withholds a hint filed outside the granted schools, even one addressed to the caller', async () => {
    const w = await world();
    seedTeacherGrant(w);
    seedClass(w, { id: 'class-elsewhere', school: SCHOOL_A2 });
    // The section homeroom read names no school, so the class is in the
    // cohort set; only the hint's own school keeps it out.
    seedSectionHomeroom(w, 'class-elsewhere', seedStaff(w));
    await expect(
      catchUp(w, () =>
        register(w, 'class-elsewhere', SCHOOL_A2, TENANT_A, TEACHER),
      ),
    ).resolves.toEqual([]);
  });

  it('FR-007 delivers no homeroom register hint to a departed staff record', async () => {
    const w = await world();
    seedTeacherGrant(w);
    seedClass(w, { id: 'class-homeroom', homeroom: seedStaff(w) });
    for (const row of w.db.staff.rows) row.deleted_at = new Date();
    await expect(
      catchUp(w, () => register(w, 'class-homeroom')),
    ).resolves.toEqual([]);
  });

  it('FR-007 reads the register of the request tenant only', async () => {
    const w = await world();
    seedTeacherGrant(w);
    await expect(
      catchUp(w, () => {
        w.db.attendance_records.rows.push({
          id: 'register-of-another-tenant',
          tenant_id: TENANT_B,
          class_id: 'class-own',
        });
        publish(w, 'attendance_record', 'register-of-another-tenant', {
          organization_id: SCHOOL_A,
          user_id: null,
        });
      }),
    ).resolves.toEqual([]);
  });

  it('FR-007 another role label keeps the role rows and gains nothing by a teacher grant', async () => {
    const w = await world();
    seedLabel(w, 'parent', SCHOOL_A);
    seedTeacherGrant(w);
    await expect(delivered(w)).resolves.toEqual(['mine', 'letter']);
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('FR-007 the labelled teacher is served by the role rows, as before', async () => {
    const w = await world();
    seedLabel(w, 'teacher', SCHOOL_A);
    const events = await delivered(w);
    expect(events).toEqual(
      expect.arrayContaining(['mine', 'letter', 'register-class-own']),
    );
    expect(events).not.toContain('register-class-sibling');
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
  });
});
