import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AlumniMentorshipMeasuresController } from './alumni-mentorship-measures.controller';
import { AlumniMentorshipMeasuresService } from './alumni-mentorship-measures.service';
import { ALUMNI_COLUMNS } from './alumni-shape-columns.spec-helper';
import { shapeDb } from './alumni-shape.spec-helper';

/** INV-CONTRACT-023: inventory approval and kill, measures and the programme report publish what the service returns. */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const MENTOR = '44444444-4444-4444-8444-444444444444';
const MENTEE = '55555555-5555-4555-8555-555555555555';
const SCOPE = { tenantId: TENANT, organizationId: SCHOOL, actorId: MENTOR };

function world() {
  const db = shapeDb(ALUMNI_COLUMNS);
  const relationship = db.seed('mentorship_relationships', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    mentor_user_id: MENTOR,
    mentee_user_id: MENTEE,
    state: 'ACTIVE',
  });
  const scopes = { holds: async () => false } as never;
  const service = new AlumniMentorshipMeasuresService(db.prisma, scopes);
  return { db, service, relationshipId: relationship.id as string };
}

const check = (handler: string, value: unknown) =>
  expect(
    routeResponseMismatches(AlumniMentorshipMeasuresController, handler, value),
  ).toEqual([]);

describe('INV-CONTRACT-023 alumni mentorship measure responses match their published DTOs', () => {
  it('report and record before any inventory: NOT_COLLECTED', async () => {
    const { service, relationshipId } = world();
    const report = await service.report(SCOPE);
    const notCollected = await service.recordMeasure(SCOPE, {
      intent_id: 'b1111111-1111-4111-8111-111111111111',
      relationship_id: relationshipId,
      kind: 'MEETING',
      observed: true,
      occurred_at: '2026-06-15T10:00:00Z',
    });
    expect(report.inventoryId).toBeNull();
    expect(notCollected).toEqual({ collected: false, status: 'NOT_COLLECTED' });
    check('report', report);
    check('record', notCollected);
  });

  it('approve (first write and replay), record (collected and replay), report with counts', async () => {
    const { service, relationshipId } = world();
    const inventory = {
      intent_id: 'b2222222-2222-4222-8222-222222222222',
      purpose: 'Programme improvement',
      measure_kinds: ['MEETING' as const, 'FEEDBACK' as const],
      denominator_rule: 'Active relationships',
      nonresponse_rule: 'Reported as missing',
      retention_rule: '2 years',
      effective_from: '2026-01-01T00:00:00Z',
    };
    const approved = await service.approveInventory(SCOPE, inventory);
    const approvedReplay = await service.approveInventory(SCOPE, inventory);
    expect(approvedReplay).toEqual(approved);
    check('approve', approved);
    check('approve', approvedReplay);
    const measures = [];
    for (let i = 0; i < 5; i += 1) {
      measures.push(
        await service.recordMeasure(SCOPE, {
          intent_id: `b3333333-3333-4333-8333-33333333333${i}`,
          relationship_id: relationshipId,
          kind: 'MEETING',
          observed: i % 2 === 0,
          occurred_at: '2026-06-15T10:00:00Z',
        }),
      );
    }
    const replay = await service.recordMeasure(SCOPE, {
      intent_id: 'b3333333-3333-4333-8333-333333333330',
      relationship_id: relationshipId,
      kind: 'MEETING',
      observed: true,
      occurred_at: '2026-06-15T10:00:00Z',
    });
    expect(replay).toEqual(measures[0]);
    for (const value of [...measures, replay]) check('record', value);
    const report = await service.report(SCOPE);
    const statuses = report.measures.map((m) => m.status);
    expect(statuses).toEqual(
      expect.arrayContaining(['COLLECTED', 'NOT_COLLECTED']),
    );
    check('report', report);
  });

  it('report suppresses a measure below the minimum cohort', async () => {
    const { service, relationshipId } = world();
    await service.approveInventory(SCOPE, {
      intent_id: 'b4444444-4444-4444-8444-444444444444',
      purpose: 'Programme improvement',
      measure_kinds: ['FEEDBACK'],
      denominator_rule: 'Active relationships',
      nonresponse_rule: 'Reported as missing',
      retention_rule: '2 years',
      effective_from: '2026-01-01T00:00:00Z',
    });
    await service.recordMeasure(SCOPE, {
      intent_id: 'b5555555-5555-4555-8555-555555555555',
      relationship_id: relationshipId,
      kind: 'FEEDBACK',
      observed: true,
      occurred_at: '2026-06-15T10:00:00Z',
    });
    const report = await service.report(SCOPE);
    expect(report.measures.map((m) => m.status)).toContain('SUPPRESSED');
    check('report', report);
  });
  it('kill: the killed inventory id and flag', async () => {
    const { db, service } = world();
    const approved = await service.approveInventory(SCOPE, {
      intent_id: 'b6666666-6666-4666-8666-666666666666',
      purpose: 'Programme improvement',
      measure_kinds: ['MEETING'],
      denominator_rule: 'Active relationships',
      nonresponse_rule: 'Reported as missing',
      retention_rule: '2 years',
      effective_from: '2026-01-01T00:00:00Z',
    });
    const killed = await service.killInventory(SCOPE, approved.id);
    expect(killed).toEqual({ id: approved.id, kill_switch: true });
    expect(db.rows('mentorship_event_inventories')[0].kill_switch).toBe(true);
    check('kill', killed);
  });
});
