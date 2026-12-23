import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { LmsUnlockingController } from './lms-unlocking.controller';
import { LmsUnlockingGraphService } from './lms-unlocking-graph.service';
import { LmsUnlockingOverrideService } from './lms-unlocking-override.service';
import {
  MemoryDb,
  SCHOOL,
  TENANT,
  actorOf,
  holdsCapability,
  uuid,
} from './lms-discussion.spec-helper';

/** INV-CONTRACT-023: prerequisite graph and override routes publish what their services return. */
const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(LmsUnlockingController, handler, body).map(
    (problem) => `${handler}: ${problem}`,
  );

describe('INV-CONTRACT-023 unlocking responses match their published DTOs', () => {
  const teacher = uuid();
  const learner = uuid();
  const course = uuid();
  const A = '00000000-0000-4000-8000-00000000000a';
  const B = '00000000-0000-4000-8000-00000000000b';
  let db: MemoryDb;

  beforeEach(() => {
    db = new MemoryDb();
    db.tables.courses.push({ id: course, tenant_id: TENANT });
    db.tables.course_units.push(
      { id: A, tenant_id: TENANT, course_id: course, deleted_at: null },
      { id: B, tenant_id: TENANT, course_id: course, deleted_at: null },
    );
  });

  it('saveGraph and override: a saved graph, its replay, a first and a superseding override', async () => {
    const graphs = new LmsUnlockingGraphService(db.prisma());
    const overrides = new LmsUnlockingOverrideService(
      db.prisma(),
      holdsCapability,
    );
    const graphBody = {
      intent_id: uuid(),
      organization_id: SCHOOL,
      base_version: 0,
      edges: [{ module_id: A, requires_module_id: B }],
    };
    const saved = await graphs.saveGraph(actorOf(teacher), course, graphBody);
    const savedAgain = await graphs.saveGraph(
      actorOf(teacher),
      course,
      graphBody,
    );
    db.tables.lms_completion_evidence.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      course_id: course,
      module_id: B,
      learner_id: learner,
      evidence_version: 1,
      revoked_at: null,
    });
    const override = (corrected_version: number) =>
      overrides.override(actorOf(teacher), course, {
        intent_id: uuid(),
        organization_id: SCHOOL,
        kind: 'completion',
        module_id: B,
        learner_id: learner,
        corrected_version,
        seen_evidence_version: 1,
        reason: 'revocation was an error',
      });
    const first = await override(1);
    const prerequisite = await overrides.override(actorOf(teacher), course, {
      intent_id: uuid(),
      organization_id: SCHOOL,
      kind: 'prerequisite',
      module_id: A,
      corrected_version: 1,
      reason: 'graph correction',
    });
    const second = await override(1);
    expect(savedAgain).toEqual(saved);
    expect(first.supersedes_id).toBeNull();
    expect(second.supersedes_id).toBe(first.override_id);
    expect([
      ...shape('saveGraph', saved),
      ...shape('saveGraph', savedAgain),
      ...shape('override', first),
      ...shape('override', prerequisite),
      ...shape('override', second),
    ]).toEqual([]);
  });
});
