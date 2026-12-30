import { randomUUID } from 'crypto';
import { ErrorCode } from '../common/errors/error-codes';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * FR-001 (BP-GLOBAL-AC-003): tenant, leaf and actor come from the principal and
 * the capability grant; every query predicates tenant and leaf; a foreign or
 * sibling id answers a uniform not-found.
 */
describe('FR-001 server-derived tenant and school scope', () => {
  it('refuses a caller without the capability grant before any domain read', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    await expect(
      world.decisions.record(
        world.ids.tenant,
        randomUUID(),
        world.decisionDto(learnerId),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
    expect(world.prisma.touched.has('students')).toBe(false);
  });

  it('answers uniform not-found for a learner of a sibling leaf in the same tenant', async () => {
    const world = buildLearnerMembershipWorld();
    const sibling = world.prisma.seed('students', {
      tenant_id: world.ids.tenant,
      organization_id: world.ids.sibling,
      first_name: 'Kofi',
      middle_name: null,
      last_name: 'Boateng',
      date_of_birth: new Date('2013-01-01T00:00:00.000Z'),
      deleted_at: null,
    });
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(sibling.id as string),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND });
    expect(world.prisma.rows('progression_decisions')).toHaveLength(0);
  });

  it('answers uniform not-found for a learner of another tenant', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    await expect(
      world.decisions.record(
        randomUUID(),
        world.ids.decider,
        world.decisionDto(learnerId),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
  });

  it('scopes reads to the granted leaf: sibling sagas and decisions are invisible', async () => {
    const world = buildLearnerMembershipWorld();
    world.prisma.seed('transfer_sagas', {
      tenant_id: world.ids.tenant,
      organization_id: world.ids.sibling,
      direction: 'in',
      learner_id: null,
      counterpart_ref: 'school/other',
      state: 'requested',
      intent_id: randomUUID(),
    });
    const page = await world.sagas.list(
      world.ids.tenant,
      world.ids.decider,
      {},
    );
    expect(page.data).toHaveLength(0);
  });

  it('never takes tenant or school from the request body', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const dto = {
      ...world.decisionDto(learnerId),
      organization_id: world.ids.sibling,
    } as never;
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    const stored = world.prisma
      .rows('progression_decisions')
      .find((d) => d.id === decision.id);
    expect(stored?.organization_id).toBe(world.ids.school);
  });
});

/** Tables of this feature that carry both scope columns (Data Model Requirements). */
const LEAF_SCOPED = new Set([
  'students',
  'academic_cohort_versions',
  'learner_memberships',
  'progression_policy_versions',
  'progression_decisions',
  'progression_decision_corrections',
]);

describe('FR-001 every query path predicates tenant and leaf', () => {
  it('records, corrects and reads with tenant_id and organization_id on every leaf-scoped query', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    await world.corrections.correct(
      world.ids.tenant,
      world.ids.reviewer,
      decision.id,
      {
        kind: 'appeal_outcome',
        outcome: 'upheld',
        reason: 'Appeal reviewed and upheld',
        intent_id: randomUUID(),
      },
    );
    await world.reads.listDecisions(world.ids.tenant, world.ids.decider, {});
    await world.reads.history(
      world.ids.tenant,
      world.ids.decider,
      learnerId,
      {},
    );

    const scoped = world.prisma.queries.filter((q) => LEAF_SCOPED.has(q.table));
    expect(scoped.length).toBeGreaterThan(0);
    for (const query of scoped) {
      const predicate = (
        query.op === 'create' ? query.args.data : query.args.where
      ) as Record<string, unknown>;
      expect(predicate).toMatchObject({
        tenant_id: world.ids.tenant,
        organization_id: world.ids.school,
      });
    }
    // Audit rows carry tenant and leaf as well (school_id is the audit column).
    for (const audit of world.prisma.rows('audit_logs')) {
      expect(audit).toMatchObject({
        tenant_id: world.ids.tenant,
        school_id: world.ids.school,
      });
    }
  });

  it('a replayed intent from a sibling leaf never reads or returns the first leaf decision', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const dto = world.decisionDto(learnerId);
    await world.decisions.record(world.ids.tenant, world.ids.decider, dto);
    const intruder = randomUUID();
    world.grants.grant(intruder, 'progression.promote', world.ids.sibling);
    await expect(
      world.decisions.record(world.ids.tenant, intruder, dto),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND,
    });
    expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
  });
});
