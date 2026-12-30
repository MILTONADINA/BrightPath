/**
 * Feature 01 FR-002 and FR-004, feature 26 FR-007 (INV-AUTHZ-046): a teacher
 * of the operator chain holds only an access_grants row (no user_roles row) and
 * reads their own classes, one of their assessments and their event hints over
 * the real routes. Every other caller and record is refused or withheld.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ErrorCode } from '../common/errors/error-codes';
import { teacherApp } from './teacher-grant-read-app.spec-helper';
import {
  OTHER_TEACHER,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  TEACHER,
  TENANT_A,
  TENANT_B,
  seedAssessment,
  seedAssignment,
  seedClass,
  seedStaff,
  seedTeacherGrant,
  teacherWorld,
  type TeacherWorld,
} from './teacher-grant-read.spec-helper';

const OWN = '4a000000-0000-4000-8000-00000000004a';
const OTHER_CLASS = '4b000000-0000-4000-8000-00000000004b';
const SIBLING = '4c000000-0000-4000-8000-00000000004c';
const FOREIGN = '4d000000-0000-4000-8000-00000000004d';
const MARKABLE = '/attendance/markable-classes';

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
  seedAssessment(w, OWN, 'class-own', 'maths');
  seedAssessment(w, OTHER_CLASS, 'class-other', 'maths');
  seedAssessment(w, SIBLING, 'class-sibling', 'maths');
  seedAssessment(w, FOREIGN, 'class-foreign', 'maths');
  return w;
}

/** One register hint per class, filed untargeted under its school. */
function publishRegisters(w: TeacherWorld): void {
  const classes = [
    ['class-own', TENANT_A, SCHOOL_A],
    ['class-other', TENANT_A, SCHOOL_A],
    ['class-sibling', TENANT_A, SCHOOL_A2],
    ['class-foreign', TENANT_B, SCHOOL_B],
  ];
  classes.forEach(([classId, tenant, school], at) => {
    const entity = `register-${classId}`;
    w.db.attendance_records.rows.push({
      id: entity,
      tenant_id: tenant,
      class_id: classId,
    });
    w.db.realtime_events.rows.push({
      cursor: BigInt(at + 1),
      id: `event-${entity}`,
      tenant_id: tenant,
      organization_id: school,
      user_id: null,
      event_type: 'attendance_update',
      entity_type: 'attendance_record',
      entity_id: entity,
      payload: {},
      created_at: new Date(),
      expires_at: new Date(Date.now() + 3_600_000),
    });
  });
}

describe('grant-only teacher reads over the real routes', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function open(w: TeacherWorld, actor = TEACHER) {
    app = await teacherApp(w, actor);
    return request(app.getHttpServer());
  }

  async function granted() {
    const w = await world();
    seedTeacherGrant(w);
    expect(w.db.user_roles.rows).toEqual([]);
    return { w, http: await open(w) };
  }

  it('FR-002 GET markable-classes lists their own class only', async () => {
    const { http } = await granted();
    const response = await http.get(MARKABLE);
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([{ id: 'class-own' }]);
  });

  it('FR-004 GET assessments/:id reads an assessment they teach', async () => {
    const { http } = await granted();
    const response = await http.get(`/assessments/${OWN}`);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: OWN });
  });

  it.each([
    ['another teacher class', OTHER_CLASS, 403],
    ['a school outside the grant', SIBLING, 404],
    ['another tenant', FOREIGN, 404],
  ])('FR-004 GET assessments/:id refuses %s', async (_name, id, status) => {
    const { http } = await granted();
    expect((await http.get(`/assessments/${id}`)).status).toBe(status);
  });

  it.each(['statistics', 'grades'])(
    'FR-004 GET assessments/:id/%s stays label-only',
    async (leaf) => {
      const { http } = await granted();
      const response = await http.get(`/assessments/${OWN}/${leaf}`);
      expect(response.status).toBe(403);
    },
  );

  it('FR-007 GET events catches up on their own class only', async () => {
    const { w, http } = await granted();
    const anchor = await http.get('/events');
    expect(anchor.status).toBe(200);
    publishRegisters(w);
    const page = await http.get(`/events?after=${anchor.body.next_cursor}`);
    expect(page.status).toBe(200);
    expect(page.body.events).toEqual([
      expect.objectContaining({ entity_id: 'register-class-own' }),
    ]);
  });

  it.each([MARKABLE, `/assessments/${OWN}`, '/events'])(
    'GET %s refuses a principal with no grant',
    async (path) => {
      const http = await open(await world());
      const response = await http.get(path);
      expect(response.status).toBe(403);
      if (path !== '/events') {
        expect(response.body.code).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
      }
    },
  );
});
