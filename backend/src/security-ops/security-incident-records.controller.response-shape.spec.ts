import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SecurityIncidentRecordsController } from './security-incident-records.controller';
import { SecurityIncidentEvidenceService } from './security-incident-evidence.service';
import { SecurityIncidentActorsService } from './security-incident-actors.service';
import {
  actorOf,
  SCHOOL_A,
  seedProfile,
  TENANT,
} from './security-ops-fake-db.spec-helper';
import { shapeDb, shapeUuid as uuid } from './security-ops-shape.spec-helper';

/** INV-CONTRACT-023: incident evidence and actor-change routes publish what their services return. */
const REPORTER = '33333333-3333-4333-8333-333333333333';
const INCIDENT = '77777777-7777-4777-8777-777777777777';
const t0 = new Date('2026-05-01T09:00:00Z');

function setup() {
  const { db, prisma } = shapeDb();
  seedProfile(db, REPORTER);
  db.seed('security_retention_policies', {
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    record_kind: 'incident_evidence',
    retention_class: 'incident_lb08',
    period_days: 365,
    version: 1,
  });
  return {
    db,
    evidence: new SecurityIncidentEvidenceService(prisma),
    incidentActors: new SecurityIncidentActorsService(prisma),
  };
}

describe('INV-CONTRACT-023 incident evidence responses match their published DTOs', () => {
  it('read (one version and after an append with typed references) and append (first write and replay)', async () => {
    const { evidence } = setup();
    const actor = actorOf(REPORTER);
    await evidence.record(
      actor,
      {
        id: INCIDENT,
        incident_type: 'damage',
        severity: 'low',
        title: 'Broken lock',
        description: 'Lock broken in Block C',
        location: 'Block C',
      },
      t0,
    );
    const initial = await evidence.readEvidence(actor, INCIDENT, t0);
    const append = {
      intent_id: uuid(1),
      description: 'Corrected account',
      reason: 'clarified',
      persons_involved: ['p-1'],
      witnesses: ['w-1'],
      typed_references: [{ kind: 'photo', reference: 'ref-1' }],
    };
    const appended = await evidence.appendEvidence(actor, INCIDENT, append, t0);
    const replay = await evidence.appendEvidence(actor, INCIDENT, append, t0);
    const after = await evidence.readEvidence(actor, INCIDENT, t0);
    expect(after.versions).toHaveLength(2);
    expect(after.current?.typed_references).toEqual([
      { kind: 'photo', reference: 'ref-1' },
    ]);
    const problems = [
      ...[initial, after].map((body) =>
        routeResponseMismatches(
          SecurityIncidentRecordsController,
          'read',
          body,
        ),
      ),
      ...[appended, replay].map((body) =>
        routeResponseMismatches(
          SecurityIncidentRecordsController,
          'append',
          body,
        ),
      ),
    ];
    expect(problems).toEqual([[], [], [], []]);
  });

  it('changeActor: add, its replay, an end and its replay', async () => {
    const { db, evidence, incidentActors } = setup();
    const HANDLER = '44444444-4444-4444-8444-444444444444';
    seedProfile(db, HANDLER);
    const actor = actorOf(REPORTER);
    await evidence.record(
      actor,
      {
        id: INCIDENT,
        incident_type: 'damage',
        severity: 'low',
        title: 'Broken lock',
        description: 'Lock broken in Block C',
        location: 'Block C',
      },
      t0,
    );
    const add = {
      intent_id: uuid(2),
      principal_id: HANDLER,
      role: 'handler' as const,
      action: 'add' as const,
    };
    const end = { ...add, intent_id: uuid(3), action: 'end' as const };
    const t1 = new Date('2026-05-02T09:00:00Z');
    const bodies = [
      await incidentActors.change(actor, INCIDENT, add, t0),
      await incidentActors.change(actor, INCIDENT, add, t0),
      await incidentActors.change(actor, INCIDENT, end, t1),
      await incidentActors.change(actor, INCIDENT, end, t1),
    ];
    expect(bodies.map((body) => body.effective_to)).toEqual([
      null,
      null,
      t1,
      t1,
    ]);
    expect(
      bodies.map((body) =>
        routeResponseMismatches(
          SecurityIncidentRecordsController,
          'changeActor',
          body,
        ),
      ),
    ).toEqual([[], [], [], []]);
  });
});
