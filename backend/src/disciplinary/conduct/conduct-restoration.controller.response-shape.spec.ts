import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ConductRestorationController } from './conduct-restoration.controller';
import { ConductRestorationService } from './conduct-restoration.service';
import {
  ACTOR,
  conductWorld,
  INCIDENT,
  SCHOOL,
  shapeUuid as uuid,
  TENANT,
} from './conduct-shape-db.spec-helper';

/** INV-CONTRACT-023: restoration routes publish what their service returns. */
const APPEAL = uuid(1);
const route = (handler: string, body: unknown) =>
  routeResponseMismatches(ConductRestorationController, handler, body);

describe('INV-CONTRACT-023 restoration responses match their published DTOs', () => {
  it('status undecided, pending and restored; record and replay', async () => {
    const db = conductWorld();
    db.seed('conduct_appeals', {
      id: APPEAL,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      behavior_incident_id: INCIDENT,
    });
    const service = new ConductRestorationService(db.client());
    const undecided = await service.status(TENANT, ACTOR, APPEAL);
    db.seed('conduct_appeal_decisions', {
      tenant_id: TENANT,
      appeal_id: APPEAL,
      outcome: 'overturned',
      decided_at: new Date('2026-05-01T09:00:00Z'),
    });
    const pending = await service.status(TENANT, ACTOR, APPEAL);
    const dto = { intent_id: uuid(2), reasons: 'Record corrected' };
    const recorded = await service.record(TENANT, ACTOR, APPEAL, dto);
    const replay = await service.record(TENANT, ACTOR, APPEAL, dto);
    const restored = await service.status(TENANT, ACTOR, APPEAL);
    expect(undecided.decision).toBeNull();
    expect(pending.restoration_pending).toBe(true);
    expect(restored.restoration).not.toBeNull();
    expect([
      route('restorationStatus', undecided),
      route('restorationStatus', pending),
      route('restorationStatus', restored),
      route('recordRestoration', recorded),
      route('recordRestoration', replay),
    ]).toEqual([[], [], [], [], []]);
  });
});
