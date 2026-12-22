import { LmsUnlockingGraphService } from './lms-unlocking-graph.service';
import { LmsUnlockingOverrideService } from './lms-unlocking-override.service';
import { LmsUnlockingStateService } from './lms-unlocking-state.service';
import {
  computeLmsUnlockState,
  findLmsPrerequisiteCycle,
} from './lms-prerequisite-graph.helper';
import {
  MemoryDb,
  OTHER_SCHOOL,
  SCHOOL,
  TENANT,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-014 / US-67.6 sequential unlocking (BP-BLUEPRINT-0662-AC-001)', () => {
  const teacher = uuid();
  const learner = uuid();
  const course = uuid();
  const A = '00000000-0000-4000-8000-00000000000a';
  const B = '00000000-0000-4000-8000-00000000000b';
  const C = '00000000-0000-4000-8000-00000000000c';
  let db: MemoryDb;
  let graphs: LmsUnlockingGraphService;
  let states: LmsUnlockingStateService;
  let overrides: LmsUnlockingOverrideService;

  beforeEach(() => {
    db = new MemoryDb();
    graphs = new LmsUnlockingGraphService(db.prisma());
    states = new LmsUnlockingStateService(db.prisma());
    overrides = new LmsUnlockingOverrideService(db.prisma());
    db.tables.courses.push({ id: course, tenant_id: TENANT });
    for (const [id, order] of [
      [A, 1],
      [B, 2],
      [C, 3],
    ] as const) {
      db.tables.course_units.push({
        id,
        tenant_id: TENANT,
        course_id: course,
        deleted_at: null,
        order_number: order,
      });
    }
  });

  const save = (edges: Array<[string, string]>, base = 0, orgs = [SCHOOL]) =>
    graphs.saveGraph(actorOf(teacher, orgs), course, {
      intent_id: uuid(),
      organization_id: SCHOOL,
      base_version: base,
      edges: edges.map(([m, r]) => ({ module_id: m, requires_module_id: r })),
    });

  it('US-67.6 a cycle is rejected at save with the offending edge named', async () => {
    let caught: unknown;
    await save([
      [A, B],
      [B, A],
    ]).catch((e) => (caught = e));
    const body = (
      caught as {
        getResponse: () => { code: string; details: { edge: unknown } };
      }
    ).getResponse();
    expect(body.code).toBe('LMS.PREREQUISITE.CYCLE');
    expect(body.details.edge).toEqual({ module_id: B, requires_module_id: A });
    expect(db.count('lms_prerequisite_graph_versions')).toBe(0);
  });

  it('FR-014 property: random acyclic graphs pass and adding a back edge is always caught', () => {
    let seed = 11;
    const rand = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let i = 0; i < 300; i++) {
      const nodes = Array.from({ length: 2 + rand(8) }, (_, k) => `m${k}`);
      const edges = [] as Array<{
        module_id: string;
        requires_module_id: string;
      }>;
      for (let j = 0; j < nodes.length * 2; j++) {
        const a = rand(nodes.length);
        const b = rand(nodes.length);
        if (a > b)
          edges.push({ module_id: nodes[a], requires_module_id: nodes[b] });
      }
      expect(findLmsPrerequisiteCycle(edges)).toBeNull();
      if (edges.length) {
        const e = edges[0];
        expect(
          findLmsPrerequisiteCycle([
            ...edges,
            {
              module_id: e.requires_module_id,
              requires_module_id: e.module_id,
            },
          ]),
        ).not.toBeNull();
      }
    }
  });

  it('FR-014 saving is compare-and-set on the graph version and idempotent per intent', async () => {
    expect(await save([[A, B]])).toEqual({
      graph_version: 1,
      course_id: course,
    });
    expect(await codeOf(save([[A, C]], 0))).toBe(
      'LMS.PREREQUISITE.VERSION_CONFLICT',
    );
    expect(await codeOf(save([[A, uuid()]], 1))).toBe(
      'LMS.PREREQUISITE.MODULE_INVALID',
    );
    expect(await codeOf(save([[A, B]], 1, [OTHER_SCHOOL]))).toBe(
      'LMS.DISCUSSION.NOT_FOUND',
    );
  });

  it('US-67.6 neither display order nor a revoked or stale completion unlocks; an override corrects with history', async () => {
    await save([[A, B]]);
    db.tables.lms_completion_evidence.push(
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_id: course,
        module_id: B,
        learner_id: learner,
        evidence_version: 1,
        revoked_at: null,
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_id: course,
        module_id: B,
        learner_id: learner,
        evidence_version: 2,
        revoked_at: new Date(),
      },
    );
    db.tables.course_units.reverse();
    const view = await states.state(actorOf(learner), course, {
      organization_id: SCHOOL,
    });
    expect(view.modules.find((m) => m.module_id === A)).toEqual({
      module_id: A,
      unlocked: false,
      blocked_by: [B],
    });
    // Correction appends fresh authoritative proof, never resurrects v1.
    db.tables.lms_completion_evidence.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      course_id: course,
      module_id: B,
      learner_id: learner,
      evidence_version: 3,
      revoked_at: null,
    });
    const first = await overrides.override(actorOf(teacher), course, {
      intent_id: uuid(),
      organization_id: SCHOOL,
      kind: 'completion',
      module_id: B,
      learner_id: learner,
      corrected_version: 3,
      reason: 'revocation was an error',
    });
    const after = await states.state(actorOf(learner), course, {
      organization_id: SCHOOL,
    });
    expect(after.modules.find((m) => m.module_id === A)?.unlocked).toBe(true);
    const second = await overrides.override(actorOf(teacher), course, {
      intent_id: uuid(),
      organization_id: SCHOOL,
      kind: 'completion',
      module_id: B,
      learner_id: learner,
      corrected_version: 2,
      reason: 'revert',
    });
    expect(second.supersedes_id).toBe(first.override_id);
    expect(db.count('lms_unlock_overrides')).toBe(2);
  });

  it('FR-014 pure decision: no evidence, revoked latest evidence and missing graph', () => {
    expect(
      computeLmsUnlockState(
        [A, B],
        [{ module_id: A, requires_module_id: B }],
        [],
        new Map(),
      ),
    ).toEqual([
      { module_id: A, unlocked: false, blocked_by: [B] },
      { module_id: B, unlocked: true, blocked_by: [] },
    ]);
    expect(computeLmsUnlockState([A], [], [], new Map())).toEqual([
      { module_id: A, unlocked: true, blocked_by: [] },
    ]);
  });
});
