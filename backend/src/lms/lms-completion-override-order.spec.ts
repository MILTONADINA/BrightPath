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

  it('stamps the override with the server time, under the school lock, whatever the body carries', async () => {
    const f = fixture();
    f.evidence(1, 'complete');
    let lockedAt = 0;
    f.db.whileWaiting = () => {
      lockedAt = Date.now();
    };
    const forged = Object.assign(f.body(1), { created_at: FUTURE });
    await f.service.override(actorOf(teacher), course, forged);
    const stamped = Number(f.db.tables.lms_unlock_overrides[0].created_at);
    expect(lockedAt).toBeGreaterThan(0);
    expect(stamped).toBeGreaterThanOrEqual(lockedAt);
    expect(stamped).toBeLessThanOrEqual(Date.now());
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
});
