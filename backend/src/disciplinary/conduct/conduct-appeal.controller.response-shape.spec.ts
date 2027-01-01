import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ConductAppealController } from './conduct-appeal.controller';
import { ConductAppealDecisionService } from './conduct-appeal-decision.service';
import { ConductAppealService } from './conduct-appeal.service';
import { ConductPolicyDraftController } from './conduct-policy-draft.controller';
import { ConductPolicyVersionService } from './conduct-policy-version.service';
import {
  ACTOR,
  conductWorld,
  INCIDENT,
  SCHOOL,
  seedConductPolicy,
  shapeUuid as uuid,
  TENANT,
} from './conduct-shape-db.spec-helper';

/** INV-CONTRACT-023: appeal and policy routes publish what their services return. */
const HEARING = uuid(1);
const REVIEWER = uuid(2);
const route = (handler: string, body: unknown) =>
  routeResponseMismatches(ConductAppealController, handler, body);
/** FR-025: publication answers the version view. */
const published = (body: unknown) =>
  routeResponseMismatches(ConductPolicyDraftController, 'publish', body);

function world() {
  const db = conductWorld();
  db.seed('organizations', { id: SCHOOL, tenant_id: TENANT });
  db.seed('user_roles', {
    user_id: REVIEWER,
    tenant_id: TENANT,
    role: 'principal',
    organization_id: SCHOOL,
  });
  db.seed('public_users', {
    id: REVIEWER,
    tenant_id: TENANT,
    deleted_at: null,
  });
  db.seed('disciplinary_hearings', {
    id: HEARING,
    tenant_id: TENANT,
    incident_id: INCIDENT,
    decision: 'substantiated',
    is_final: true,
    finalized_at: new Date(Date.now() - 86_400_000),
    presided_by: uuid(3),
  });
  db.seed('conduct_conflict_checks', {
    tenant_id: TENANT,
    behavior_incident_id: INCIDENT,
    person_user_id: REVIEWER,
    role: 'appeal_reviewer',
    conflict_declared: false,
    checked_at: new Date('2026-02-01T00:00:00Z'),
  });
  return db;
}

describe('INV-CONTRACT-023 conduct appeal responses match their published DTOs', () => {
  it('policy versions (bare and fully configured), filing and replay, decision and projections', async () => {
    const db = world();
    const prisma = db.client();
    const policies = new ConductPolicyVersionService(prisma);
    const bare = await policies.create(TENANT, ACTOR, {
      intent_id: uuid(6),
      organization_id: SCHOOL,
      jurisdiction: 'KE',
      effective_from: '2026-01-01T00:00:00Z',
    });
    const configured = await policies.create(TENANT, ACTOR, {
      intent_id: uuid(7),
      organization_id: SCHOOL,
      jurisdiction: 'KE',
      effective_from: '2026-01-01T00:00:00Z',
      effective_until: '2027-01-01T00:00:00Z',
      proof_standard: 'balance_of_probabilities',
      appeal_window_days: 30,
      aggregate_min_cell_size: 3,
      allowed_outcome_types: ['warning'],
    });
    db.tables.conduct_policy_versions = [];
    seedConductPolicy(db);
    const appeals = new ConductAppealService(prisma, policies);
    const filing = { intent_id: uuid(4), channel_available: true };
    const filed = await appeals.file(TENANT, ACTOR, HEARING, filing);
    const replay = await appeals.file(TENANT, ACTOR, HEARING, filing);
    const decisions = new ConductAppealDecisionService(prisma);
    const undecided = await decisions.projection(TENANT, ACTOR, filed.id);
    const decided = await decisions.decide(TENANT, REVIEWER, filed.id, {
      intent_id: uuid(5),
      outcome: 'overturned',
      reasons: 'New evidence',
    });
    const overturned = await decisions.projection(TENANT, ACTOR, filed.id);
    expect(bare.effective_until).toBeNull();
    expect(replay.replayed).toBe(true);
    expect(overturned.correctedByAppealId).toBe(filed.id);
    expect([
      published(bare),
      published(configured),
      route('fileAppeal', filed),
      route('fileAppeal', replay),
      route('decideAppeal', decided),
      route('appealProjection', undecided),
      route('appealProjection', overturned),
    ]).toEqual([[], [], [], [], [], [], []]);
  });
});
