import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { CONDUCT_SAFETY_AUTHORITY_CAPABILITY } from '../../common/capabilities/conduct-due-process.capabilities';
import { ConductProtectiveMeasureController } from './conduct-protective-measure.controller';
import { ConductProtectiveMeasureService } from './conduct-protective-measure.service';
import {
  ACTOR,
  conductWorld,
  INCIDENT,
  SCHOOL,
  shapeUuid as uuid,
  STUDENT,
  TENANT,
} from './conduct-shape-db.spec-helper';

/** INV-CONTRACT-023: protective-measure routes publish what their service returns. */
const now = new Date('2026-06-01T09:00:00Z');
const day = 86_400_000;
const at = (days: number) => new Date(now.getTime() + days * day);
const route = (handler: string, body: unknown) =>
  routeResponseMismatches(ConductProtectiveMeasureController, handler, body);

describe('INV-CONTRACT-023 protective-measure responses match their published DTOs', () => {
  it('record and replay, the incident list (reviewed and not) and the escalations', async () => {
    const db = conductWorld();
    db.seed('conduct_safety_assignments', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: ACTOR,
      capability: CONDUCT_SAFETY_AUTHORITY_CAPABILITY,
      revoked_at: null,
    });
    const overdue = db.seed('conduct_protective_measures', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: STUDENT,
      behavior_incident_id: INCIDENT,
      action: 'monitoring',
      safety_authority_id: ACTOR,
      created_at: at(-10),
      review_by: at(-2),
      expires_at: at(-1),
    });
    db.seed('conduct_measure_reviews', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      measure_id: overdue.id,
      decision: 'continue',
      new_review_by: null,
      new_expires_at: null,
      reviewed_at: at(-3),
    });
    const service = new ConductProtectiveMeasureService(db.client());
    const dto = {
      intent_id: uuid(1),
      action: 'monitoring' as const,
      reason_code: 'safety_interim',
      review_by: at(2).toISOString(),
      expires_at: at(7).toISOString(),
    };
    const recorded = await service.record(TENANT, ACTOR, INCIDENT, dto, now);
    const replay = await service.record(TENANT, ACTOR, INCIDENT, dto, now);
    const list = await service.listForIncident(
      TENANT,
      ACTOR,
      INCIDENT,
      50,
      now,
    );
    const escalations = await service.escalations(TENANT, ACTOR, now);
    expect(replay.replayed).toBe(true);
    expect(list.map((m) => m.last_review_decision).sort()).toEqual([
      'continue',
      null,
    ]);
    expect(escalations).toHaveLength(1);
    expect([Array.isArray(list), Array.isArray(escalations)]).toEqual([
      true,
      true,
    ]);
    expect([
      route('record', recorded),
      route('record', replay),
      ...list.map((item) => route('listForIncident', item)),
      ...escalations.map((item) => route('escalations', item)),
    ]).toEqual([[], [], [], [], []]);
  });
});
