import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { LMS_DISCUSSION_CAPABILITY as CAP } from '../common/graph-lms-discussion-unlocking-policy-helper';
import type { LmsUnlockingOverrideDto } from './dto/lms-discussion-unlocking.dto';
import {
  LMS_DISCUSSION_CAPABILITY_KEY,
  LmsDiscussionCapabilityGuard,
} from './lms-discussion-capability.guard';
import {
  MemoryDb,
  OTHER_SCHOOL,
  SCHOOL,
  TENANT,
  actorOf,
  codeOf,
  holdsCapability,
  uuid,
} from './lms-discussion.spec-helper';
import { LmsUnlockingController } from './lms-unlocking.controller';
import { LmsUnlockingGraphService } from './lms-unlocking-graph.service';
import { LmsUnlockingOverrideService } from './lms-unlocking-override.service';
import { LmsUnlockingStateService } from './lms-unlocking-state.service';

const course = uuid();
const A = uuid();
const B = uuid();
const learner = uuid();
const teacher = uuid();

/** Times around the fake clock that stamps records written through MemoryDb. */
const PAST = new Date(Date.now() - 2 * 60 * 60 * 1000);
const FUTURE = new Date(Date.now() + 60 * 60 * 1000);
/** Graph versions seeded here were saved before every override. */
const GRAPH_SAVED = new Date(Date.now() - 3 * 60 * 60 * 1000);

function fixture(authority = holdsCapability) {
  const db = new MemoryDb();
  db.tables.course_units.push(
    ...[A, B].map((id) => ({
      id,
      tenant_id: TENANT,
      course_id: course,
      deleted_at: null,
    })),
  );
  db.tables.courses.push({ id: course, tenant_id: TENANT, deleted_at: null });
  db.tables.lms_prerequisite_graph_versions.push({
    id: 'graph-1',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    course_id: course,
    version: 1,
    edges: [{ module_id: A, requires_module_id: B }],
    created_at: GRAPH_SAVED,
  });
  const states = new LmsUnlockingStateService(db.prisma());
  const service = new LmsUnlockingOverrideService(db.prisma(), authority);
  const evidence = (
    version: number,
    state: 'complete' | 'revoked',
    recorded: Date = PAST,
    effective: Date = recorded,
  ) =>
    db.tables.lms_completion_evidence.push({
      id: `evidence-${version}`,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      course_id: course,
      module_id: B,
      learner_id: learner,
      evidence_version: version,
      revoked_at: state === 'revoked' ? effective : null,
      created_at: recorded,
    });
  const body = (version: number): LmsUnlockingOverrideDto => ({
    intent_id: uuid(),
    organization_id: SCHOOL,
    kind: 'completion',
    module_id: B,
    learner_id: learner,
    corrected_version: version,
    seen_evidence_version: Math.max(
      ...db.tables.lms_completion_evidence.map((e) =>
        Number(e.evidence_version),
      ),
    ),
    reason: 'synthetic correction',
  });
  const override = (version: number, actor = actorOf(teacher)) =>
    service.override(actor, course, body(version));
  const unlocked = async () =>
    (
      await states.state(actorOf(learner), course, { organization_id: SCHOOL })
    ).modules.find((m) => m.module_id === A)?.unlocked;
  return { db, service, states, evidence, body, override, unlocked };
}

describe('FR-014 order of completion, revocation and override events', () => {
  it('the fake database clock is as strictly increasing as the row clock', () => {
    const db = new MemoryDb();
    const reads = Array.from({ length: 50 }, () => db.databaseNow().getTime());
    expect(reads).toEqual([...new Set(reads)].sort((a, b) => a - b));
  });

  it('two overrides at the same instant that disagree leave nothing in force, whatever their ids', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    f.evidence(2, 'revoked');
    await f.override(1);
    await f.override(2);
    const [first, second] = f.db.tables.lms_unlock_overrides;
    const at = new Date();
    // The one naming the unlocking version sorts last by id.
    Object.assign(first, { id: 'ffffffff', created_at: at });
    Object.assign(second, { id: '00000000', created_at: at });
    await expect(f.unlocked()).resolves.toBe(false);
  });

  it('override then revocation: the revocation wins and a replayed intent does not revive the override', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    const dto = f.body(1);
    await f.service.override(actorOf(teacher), course, dto);
    await expect(f.unlocked()).resolves.toBe(true);
    // Move the pair into the past: a second write now would postdate both.
    const minutesAgo = (n: number) => new Date(Date.now() - n * 60 * 1000);
    Object.assign(f.db.tables.lms_unlock_overrides[0], {
      created_at: minutesAgo(60),
    });
    f.evidence(2, 'revoked', minutesAgo(30));
    await expect(f.unlocked()).resolves.toBe(false);
    await f.service.override(actorOf(teacher), course, dto);
    await expect(f.unlocked()).resolves.toBe(false);
  });

  it.each([
    ['recorded after it but in effect before', FUTURE, PAST],
    ['recorded before it but in effect after', PAST, FUTURE],
  ])(
    'a revocation %s is not undone by the override',
    async (_, recorded, effective) => {
      const f = fixture();
      f.evidence(1, 'complete');
      f.evidence(2, 'revoked', recorded, effective);
      await f.override(1);
      await expect(f.unlocked()).resolves.toBe(false);
    },
  );

  it('a revocation recorded before the override but in effect at its very instant is not undone', async () => {
    const f = fixture();
    const at = new Date('2031-05-05T05:05:05.005Z');
    f.db.databaseNow = () => at;
    f.evidence(1, 'complete');
    f.evidence(2, 'revoked', PAST, at);
    await f.override(1);
    await expect(f.unlocked()).resolves.toBe(false);
  });

  it("one learner's completion override unlocks nothing for another learner", async () => {
    const f = fixture();
    const other = uuid();
    f.evidence(1, 'complete');
    f.evidence(2, 'revoked');
    f.db.tables.lms_completion_evidence.push(
      ...f.db.tables.lms_completion_evidence.map((row) => ({
        ...row,
        id: `other-${row.evidence_version}`,
        learner_id: other,
      })),
    );
    await f.override(1);
    await expect(f.unlocked()).resolves.toBe(true);
    const view = await f.states.state(actorOf(other), course, {
      organization_id: SCHOOL,
    });
    expect(view.modules.find((m) => m.module_id === A)?.unlocked).toBe(false);
  });

  it('a revocation stamped at the same instant as the override, or carrying no record time, is not undone', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    f.evidence(2, 'revoked');
    await f.override(1);
    await expect(f.unlocked()).resolves.toBe(true);
    const at = f.db.tables.lms_unlock_overrides[0].created_at;
    Object.assign(f.db.tables.lms_completion_evidence[1], { created_at: at });
    await expect(f.unlocked()).resolves.toBe(false);
    Object.assign(f.db.tables.lms_completion_evidence[1], {
      created_at: undefined,
    });
    await expect(f.unlocked()).resolves.toBe(false);
  });

  it('a revocation the author never saw is not undone: the override is refused and nothing is written', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    const dto = f.body(1); // drafted while version 1 was the latest
    f.evidence(2, 'revoked');
    await expect(
      f.service.override(actorOf(teacher), course, dto),
    ).rejects.toMatchObject({
      response: { code: 'LMS_COMPLETION_OVERRIDE_STALE' },
    });
    expect(f.db.count('lms_unlock_overrides')).toBe(0);
    await expect(f.unlocked()).resolves.toBe(false);
  });

  it('a completion override that does not say which version its author saw is refused', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    f.evidence(2, 'revoked');
    const unstated = f.body(1);
    delete unstated.seen_evidence_version;
    await expect(
      f.service.override(actorOf(teacher), course, unstated),
    ).rejects.toMatchObject({
      response: { code: 'LMS_COMPLETION_OVERRIDE_STALE' },
    });
    expect(f.db.count('lms_unlock_overrides')).toBe(0);
  });

  it('revocation then override by an authorised person: unlocked, naming the version, with history kept', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    f.evidence(2, 'revoked');
    await expect(f.unlocked()).resolves.toBe(false);
    await f.override(1);
    await expect(f.unlocked()).resolves.toBe(true);
    expect(f.db.tables.lms_unlock_overrides[0]).toMatchObject({
      actor_id: teacher,
      corrected_version: 1,
    });
    expect(f.db.count('lms_completion_evidence')).toBe(2);
  });

  it('revocation then override without the authority: the route refuses the caller', async () => {
    expect(
      Reflect.getMetadata(
        LMS_DISCUSSION_CAPABILITY_KEY,
        LmsUnlockingController.prototype.override,
      ),
    ).toBe(CAP.OVERRIDE);
    const guard = new LmsDiscussionCapabilityGuard(new Reflector(), {
      has: () => Promise.resolve(false),
      organizationsWith: () => Promise.resolve([]),
    });
    const context = new ExecutionContextHost(
      [{ user: { tenant_id: TENANT, sub: teacher } }],
      LmsUnlockingController,
      LmsUnlockingController.prototype.override,
    );
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('authority lost by the time the record is written: nothing is written', async () => {
    const f = fixture({
      has: () => Promise.resolve(false),
      organizationsWith: () => Promise.resolve([SCHOOL]),
    });
    f.evidence(1, 'complete');
    f.evidence(2, 'revoked');
    await expect(f.override(1)).rejects.toBeInstanceOf(ForbiddenException);
    expect(f.db.count('lms_unlock_overrides')).toBe(0);
    await expect(f.unlocked()).resolves.toBe(false);
  });

  it('authority in another school only: nothing is written', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    f.evidence(2, 'revoked');
    await expect(
      codeOf(f.override(1, actorOf(teacher, [OTHER_SCHOOL]))),
    ).resolves.toBe('LMS.DISCUSSION.NOT_FOUND');
    expect(f.db.count('lms_unlock_overrides')).toBe(0);
  });

  it('the learner cannot override their own revocation', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    f.evidence(2, 'revoked');
    await expect(codeOf(f.override(1, actorOf(learner)))).resolves.toBe(
      'LMS.MODERATION.SEPARATION_OF_DUTIES',
    );
    expect(f.db.count('lms_unlock_overrides')).toBe(0);
  });

  it('the learner cannot override their own revocation by typing their id in another case', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    f.evidence(2, 'revoked');
    await expect(
      codeOf(
        f.service.override(actorOf(learner), course, {
          ...f.body(1),
          learner_id: learner.toUpperCase(),
        }),
      ),
    ).resolves.toBe('LMS.MODERATION.SEPARATION_OF_DUTIES');
    expect(f.db.count('lms_unlock_overrides')).toBe(0);
  });

  it('override naming a different version: a missing one is refused and a revoked one stays locked', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    f.evidence(2, 'revoked');
    await expect(f.override(3)).rejects.toMatchObject({
      response: { code: expect.stringContaining('INVALID') },
    });
    expect(f.db.count('lms_unlock_overrides')).toBe(0);
    await f.override(2);
    await expect(f.unlocked()).resolves.toBe(false);
  });

  it('an override naming a revoked version is ignored: the latest version decides, no earlier override returns', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    f.evidence(2, 'revoked');
    await f.override(1);
    await f.override(2);
    await expect(f.unlocked()).resolves.toBe(false);
    f.evidence(3, 'complete');
    await expect(f.unlocked()).resolves.toBe(true);
  });

  it('two revocations: an override between them is spent by the second, one after both applies', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    f.evidence(2, 'revoked');
    await f.override(1);
    f.evidence(3, 'revoked', FUTURE);
    await expect(f.unlocked()).resolves.toBe(false);

    const g = fixture();
    g.evidence(1, 'complete');
    g.evidence(2, 'revoked');
    g.evidence(3, 'revoked');
    await expect(g.unlocked()).resolves.toBe(false);
    await g.override(1);
    await expect(g.unlocked()).resolves.toBe(true);
  });

  it('a stale completion proof after a layout and graph reorder stays locked', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    f.evidence(2, 'revoked');
    f.db.tables.course_units.reverse();
    f.db.tables.lms_prerequisite_graph_versions.push({
      id: 'graph-2',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      course_id: course,
      version: 2,
      edges: [{ module_id: A, requires_module_id: B }],
    });
    await expect(f.unlocked()).resolves.toBe(false);
  });

  it('stamps the override with the database clock read after the school lock, whatever the body carries', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    const calls: string[] = [];
    const database = new Date('2031-05-05T05:05:05.005Z');
    f.db.whileWaiting = () => {
      calls.push('lock');
    };
    f.db.databaseNow = () => {
      calls.push('clock');
      return database;
    };
    const forged = Object.assign(f.body(1), { created_at: FUTURE });
    await f.service.override(actorOf(teacher), course, forged);
    expect(calls).toEqual(['lock', 'clock']);
    expect(f.db.tables.lms_unlock_overrides[0].created_at).toEqual(database);
  });

  it('only the latest override decides: a later one spent by a revocation leaves nothing in force', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    f.evidence(3, 'complete');
    f.evidence(4, 'revoked');
    await f.override(3);
    await f.override(1);
    // Two writes can share a millisecond; fix which one is the later.
    f.db.tables.lms_unlock_overrides.forEach((row, index) => {
      row.created_at = new Date(Date.now() - (2 - index) * 60 * 1000);
    });
    await expect(f.unlocked()).resolves.toBe(true);
    // Version 2 revoked afterwards spends the override naming version 1; the
    // earlier one naming version 3 does not come back.
    f.evidence(2, 'revoked', FUTURE);
    await expect(f.unlocked()).resolves.toBe(false);
  });

  it('a prerequisite override corrects an erroneous edge set and is not read as a completion', async () => {
    const f = fixture();
    f.db.tables.lms_prerequisite_graph_versions.push({
      id: 'graph-0',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      course_id: course,
      version: 0,
      edges: [],
    });
    await expect(f.unlocked()).resolves.toBe(false);
    await f.service.override(actorOf(teacher), course, {
      intent_id: uuid(),
      organization_id: SCHOOL,
      kind: 'prerequisite',
      module_id: A,
      corrected_version: 0,
      reason: 'synthetic prerequisite correction',
    });
    await expect(f.unlocked()).resolves.toBe(true);
    expect(f.db.count('lms_prerequisite_graph_versions')).toBe(2);
  });

  const pinModuleA = (f: ReturnType<typeof fixture>, version: number) =>
    f.db.tables.lms_unlock_overrides.push({
      id: 'pin-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      course_id: course,
      module_id: A,
      learner_id: null,
      kind: 'prerequisite',
      corrected_version: version,
      actor_id: teacher,
      created_at: PAST,
    });

  it('a pinned graph version older than the newest 500 still gates its module', async () => {
    const f = fixture();
    for (let version = 2; version <= 501; version++)
      f.db.tables.lms_prerequisite_graph_versions.push({
        id: `graph-${version}`,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_id: course,
        version,
        edges: [],
        created_at: GRAPH_SAVED,
      });
    pinModuleA(f, 1);
    await expect(f.unlocked()).resolves.toBe(false);
  });

  it('refuses, and unlocks nothing, when a pinned graph version is not on file', async () => {
    const f = fixture();
    pinModuleA(f, 999);
    await expect(f.unlocked()).rejects.toMatchObject({
      response: { code: 'LMS_PREREQUISITE_GRAPH_INVALID' },
    });
  });

  it('refuses, and unlocks nothing, when a stored edge set is unreadable', async () => {
    const f = fixture();
    for (const edges of ['broken', [{ module_id: A }]]) {
      f.db.tables.lms_prerequisite_graph_versions[0].edges = edges;
      await expect(f.unlocked()).rejects.toMatchObject({
        response: { code: 'LMS_PREREQUISITE_GRAPH_INVALID' },
      });
    }
  });

  it('refuses an unlock read that could have cut off a newer override', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    for (let i = 0; i < 5000; i++)
      f.db.tables.lms_unlock_overrides.push({
        id: `override-${i}`,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_id: course,
        module_id: B,
        learner_id: learner,
        kind: 'completion',
        corrected_version: 1,
        created_at: PAST,
      });
    await expect(f.unlocked()).rejects.toMatchObject({
      response: { code: 'LMS_COMPLETION_READ_INCOMPLETE' },
    });
  });

  /** Version 2 adds the requirement; version 1 without it is the correction. */
  function gated() {
    const f = fixture();
    const graphs = f.db.tables.lms_prerequisite_graph_versions;
    graphs[0].edges = [];
    graphs.push({
      ...graphs[0],
      id: 'graph-2',
      version: 2,
      edges: [{ module_id: A, requires_module_id: B }],
    });
    const pin = (actorId: string) =>
      f.service.override(actorOf(actorId), course, {
        intent_id: uuid(),
        organization_id: SCHOOL,
        kind: 'prerequisite',
        module_id: A,
        corrected_version: 1,
        reason: 'synthetic prerequisite correction',
      });
    const save = () =>
      new LmsUnlockingGraphService(f.db.prisma()).saveGraph(
        actorOf(teacher),
        course,
        {
          intent_id: uuid(),
          organization_id: SCHOOL,
          base_version: 2,
          edges: [{ module_id: A, requires_module_id: B }],
        },
      );
    const unlockedFor = async (caller: string) =>
      (
        await f.states.state(actorOf(caller), course, {
          organization_id: SCHOOL,
        })
      ).modules.find((m) => m.module_id === A)?.unlocked;
    return { ...f, pin, save, unlockedFor };
  }

  it('a learner holding the override authority cannot lift their own gate with a prerequisite override', async () => {
    const f = gated();
    await expect(f.unlocked()).resolves.toBe(false);
    await f.pin(learner);
    await expect(f.unlocked()).resolves.toBe(false);
    // The record is kept, and it still corrects the graph for everyone else.
    expect(f.db.count('lms_unlock_overrides')).toBe(1);
    await expect(f.unlockedFor(uuid())).resolves.toBe(true);
  });

  it("the caller's own prerequisite override is recognised in any case of their id", async () => {
    const f = gated();
    await f.pin(learner);
    await expect(f.unlockedFor(learner.toUpperCase())).resolves.toBe(false);
  });

  it("another author's prerequisite override applies, and the caller's own later one changes nothing for them", async () => {
    const f = gated();
    await f.pin(teacher);
    await expect(f.unlocked()).resolves.toBe(true);
    await f.pin(learner);
    await expect(f.unlocked()).resolves.toBe(true);
  });

  it('a prerequisite override ends when a newer graph version is saved, and a later one applies again', async () => {
    const f = gated();
    await f.pin(teacher);
    await expect(f.unlocked()).resolves.toBe(true);
    await f.save();
    await expect(f.unlocked()).resolves.toBe(false);
    await f.pin(teacher);
    await expect(f.unlocked()).resolves.toBe(true);
  });

  it('a prerequisite override stamped at the same instant as the newest graph, or beside an undated one, does not apply', async () => {
    const f = gated();
    await f.pin(teacher);
    await expect(f.unlocked()).resolves.toBe(true);
    const newest = f.db.tables.lms_prerequisite_graph_versions[1];
    newest.created_at = f.db.tables.lms_unlock_overrides[0].created_at;
    await expect(f.unlocked()).resolves.toBe(false);
    newest.created_at = undefined;
    await expect(f.unlocked()).resolves.toBe(false);
  });

  it('stamps a graph version with the database clock read after the school lock', async () => {
    const f = gated();
    const calls: string[] = [];
    const database = new Date('2031-05-05T05:05:05.005Z');
    f.db.whileWaiting = () => {
      calls.push('lock');
    };
    f.db.databaseNow = () => {
      calls.push('clock');
      return database;
    };
    await f.save();
    expect(calls).toEqual(['lock', 'clock']);
    expect(f.db.tables.lms_prerequisite_graph_versions[2].created_at).toEqual(
      database,
    );
  });
});
