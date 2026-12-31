/**
 * J137 and J173: a grant-only drafter's version is published by a second person
 * the school named, through the real routes, guards, ports and named-approver
 * reader. Only authentication and the database are replaced.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  moduleOver,
  SCHOOL,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { AlumniModule } from '../alumni.module';
import { APPROVER, approvalWorld } from './approval-route.spec-helper';

const EVIDENCE = {
  reason: 'school decision',
  evidenceRef: 'minute 4',
  provenance: 'school meeting',
};
const WINDOW = {
  effectiveFrom: '2099-01-01T00:00:00.000Z',
  effectiveUntil: null,
};

const FAMILIES = [
  {
    name: 'J137 directory disclosure',
    path: '/alumni/directory-disclosure-policies',
    capability: 'alumni.directory_disclosure.propose',
    family: 'alumni.directory_disclosure',
    draft: { ...WINDOW, minCohort: 20, mode: 'DENY' },
    school: {},
    published: 'DIRECTORY_PUBLISH',
  },
  {
    name: 'J173 quiet hours',
    path: '/alumni/quiet-hours-policies',
    capability: 'alumni.quiet_hours.propose',
    family: 'alumni.quiet_hours',
    draft: {
      ...WINDOW,
      organizationId: SCHOOL,
      timezone: 'Africa/Nairobi',
      startMinute: 1320,
      endMinute: 360,
    },
    school: { organizationId: SCHOOL },
    published: 'QUIET_PUBLISH',
  },
];

describe.each(FAMILIES)('$name publication', (f) => {
  let app: INestApplication;
  afterEach(async () => {
    await app?.close();
  });

  it('is drafted by the grant holder and published by the named person only', async () => {
    const w = approvalWorld(f.capability, f.family);
    app = await moduleOver(w, [AlumniModule]);
    const drafted = await request(app.getHttpServer())
      .post(f.path)
      .send({ ...EVIDENCE, ...f.draft, intentId: 'draft-0001' });
    expect(drafted.body).toHaveProperty('receipt.id');
    const publish = `${f.path}/${drafted.body.receipt.id}/publish`;
    const decision = {
      ...EVIDENCE,
      ...f.school,
      intentId: 'publish-0001',
      expectedVersion: 0,
    };
    const own = await request(app.getHttpServer()).post(publish).send(decision);
    expect(own.status).toBeGreaterThanOrEqual(400);
    expect(own.status).toBeLessThan(500);
    await app.close();

    app = await moduleOver(w, [AlumniModule], { sub: APPROVER });
    const done = await request(app.getHttpServer())
      .post(publish)
      .send(decision);
    expect(done.body).toHaveProperty('receipt.operation', f.published);
    expect(done.status).toBe(200);
    expect(w.rows('user_roles')).toEqual([]);
  });
});
