import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  acceptServiceOffer,
  scheduleServiceOffer,
} from './alumni-service-contribution.helper';
import { AlumniServiceContributionsController } from './alumni-service-contributions.controller';
import { shapeAudit, shapeDb } from './alumni-shape.spec-helper';

/** INV-CONTRACT-023: engagement accept and schedule publish what their helpers return. */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const STAFF = '44444444-4444-4444-8444-444444444444';
const ALUMNUS = '66666666-6666-4666-8666-666666666666';

const check = (handler: string, value: unknown) =>
  expect(
    routeResponseMismatches(
      AlumniServiceContributionsController,
      handler,
      value,
    ),
  ).toEqual([]);

describe('INV-CONTRACT-023 alumni service contribution responses match their published DTOs', () => {
  it('accept and schedule, each first write and replay', async () => {
    const db = shapeDb();
    db.seed('alumni', {
      id: ALUMNUS,
      tenant_id: TENANT,
      student_id: 'student-1',
    });
    const family = db.seed('alumni_contribution_families', {
      tenant_id: TENANT,
      alumni_id: ALUMNUS,
      leaf_organization_id: SCHOOL,
      family: 'engagement',
      state: 'OFFERED',
    });
    const deps = { prisma: db.prisma, audit: shapeAudit() };
    const actor = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      userId: STAFF,
      capabilities: new Set([
        'alumni.contribution.accept',
        'alumni.contribution.schedule',
      ]),
    } as never;
    const id = family.id as string;
    const acceptBody = { intent_id: 'd1111111-1111-4111-8111-111111111111' };
    const accepted = await acceptServiceOffer(deps, actor, id, acceptBody);
    const acceptReplay = await acceptServiceOffer(deps, actor, id, acceptBody);
    const scheduleBody = {
      intent_id: 'd2222222-2222-4222-8222-222222222222',
      scheduled_at: '2026-07-01T09:00:00Z',
    };
    const scheduled = await scheduleServiceOffer(deps, actor, id, scheduleBody);
    const scheduleReplay = await scheduleServiceOffer(
      deps,
      actor,
      id,
      scheduleBody,
    );
    expect(acceptReplay).toEqual(accepted);
    expect(scheduleReplay).toEqual(scheduled);
    for (const value of [accepted, acceptReplay]) check('accept', value);
    for (const value of [scheduled, scheduleReplay]) check('schedule', value);
  });
});
