import { randomUUID } from 'crypto';
import { ArgumentsHost, Logger } from '@nestjs/common';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  acceptedTransferOut,
  exportBody,
} from '../testing/learner-membership-transfer-fixture';
import {
  withdrawnLearner,
  reentryDto,
} from '../testing/learner-membership-reentry-fixture';
import {
  approvedBatchDecisions,
  batchBody,
} from '../testing/learner-membership-batch-fixture';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';

/**
 * BP-GLOBAL-AC-003 / FR-001: scope is derived server-side, every query predicates
 * tenant and leaf, and a cross-scope id is indistinguishable from an absent one.
 */
describe('BP-GLOBAL-AC-003 FR-001 server-derived scope on every operation', () => {
  it('BP-GLOBAL-AC-003 FR-001: every read, update and insert across decide, batch, re-entry, saga and handover carries the principal tenant and leaf', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name'],
    });
    const a = world.addLearner();
    await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(a.learnerId),
    );
    const items = await approvedBatchDecisions(world, 2);
    await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody(items),
    );
    const w = withdrawnLearner(world);
    await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      reentryDto(world, w.learnerId, w.priorMembershipId),
    );
    const out = world.addLearner(['Kojo', 'Addo']);
    const sagaId = await acceptedTransferOut(world, out.learnerId);
    await world.handovers.issue(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      exportBody(['full_name']),
    );
    await world.sagas.list(world.ids.tenant, world.ids.decider, {});
    await world.reads.listDecisions(world.ids.tenant, world.ids.decider, {});
    await world.reads.history(
      world.ids.tenant,
      world.ids.decider,
      a.learnerId,
      {},
    );

    const scoped = world.prisma.queries.filter((q) => q.args.where);
    expect(scoped.length).toBeGreaterThan(40);
    const intentKeyLookups: string[] = [];
    for (const q of scoped) {
      expect({
        table: q.table,
        op: q.op,
        tenant: q.args.where?.tenant_id,
      }).toEqual({ table: q.table, op: q.op, tenant: world.ids.tenant });
      if (q.table === 'student_guardians') {
        // No leaf column exists on this link table: it is predicated by tenant and by a
        // learner id that assertLearnerAtLeaf already proved to be at the granted leaf.
        expect(typeof q.args.where?.student_id).toBe('string');
        continue;
      }
      const byIntentKey =
        q.args.where?.intent_id !== undefined ||
        q.args.where?.item_intent_id !== undefined;
      if (byIntentKey && q.args.where?.organization_id === undefined) {
        // Tenant-unique intent-key lookup: it must either return the leaf so the caller
        // can refuse a foreign-leaf replay, or only count (no row content is exposed).
        intentKeyLookups.push(q.table);
        expect({
          t: q.table,
          ok:
            q.op === 'count' ||
            q.args.select === undefined ||
            q.args.select.organization_id === true,
        }).toEqual({ t: q.table, ok: true });
        continue;
      }
      expect({
        table: q.table,
        op: q.op,
        leaf: q.args.where?.organization_id,
      }).toEqual({ table: q.table, op: q.op, leaf: world.ids.school });
    }
    expect(intentKeyLookups).toContain('progression_batches');
    const inserts = world.prisma.queries.filter(
      (q) => q.op === 'create' || q.op === 'createMany',
    );
    expect(inserts.length).toBeGreaterThan(10);
    for (const q of inserts) {
      const rows = (
        Array.isArray(q.args.data) ? q.args.data : [q.args.data]
      ) as Record<string, unknown>[];
      for (const row of rows) {
        expect({
          table: q.table,
          tenant: row.tenant_id,
          leaf: row.organization_id ?? row.school_id,
        }).toEqual({
          table: q.table,
          tenant: world.ids.tenant,
          leaf: world.ids.school,
        });
      }
    }
  });

  it('BP-GLOBAL-AC-003 FR-001: a sibling-leaf object reference is indistinguishable from an absent one on re-entry and saga reads', async () => {
    const world = buildLearnerMembershipWorld();
    world.grants.grant(
      world.ids.decider,
      'progression.reenter',
      world.ids.school,
    );
    const foreign = world.prisma.seed('students', {
      tenant_id: world.ids.tenant,
      organization_id: world.ids.sibling,
      first_name: 'Kofi',
      middle_name: null,
      last_name: 'Boateng',
      date_of_birth: new Date('2013-01-01T00:00:00.000Z'),
      deleted_at: null,
    });
    const foreignMembership = world.prisma.seed('learner_memberships', {
      tenant_id: world.ids.tenant,
      organization_id: world.ids.sibling,
      learner_id: foreign.id,
      period_id: world.ids.periodNow,
      cohort_id: world.currentCohort.id,
      status: 'closed',
      closed_reason: 'withdrawn',
      effective_from: new Date('2026-01-12T00:00:00.000Z'),
      effective_to: new Date('2026-03-01T00:00:00.000Z'),
    });
    const foreignSaga = world.prisma.seed('transfer_sagas', {
      tenant_id: world.ids.tenant,
      organization_id: world.ids.sibling,
      direction: 'in',
      learner_id: null,
      counterpart_ref: 'school/other',
      state: 'requested',
      intent_id: randomUUID(),
    });
    const attempt = (fn: () => Promise<unknown>) =>
      fn().then(
        () => null,
        (e: Error & { code?: string; getStatus?: () => number }) => e,
      );
    const reentry = (learner: string, prior: string) =>
      attempt(() =>
        world.reentries.reenter(
          world.ids.tenant,
          world.ids.decider,
          reentryDto(world, learner, prior),
        ),
      );
    const foreignErr = await reentry(
      foreign.id as string,
      foreignMembership.id as string,
    );
    const absentErr = await reentry(randomUUID(), randomUUID());
    expect(foreignErr?.code).toBe(ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND);
    expect({
      code: foreignErr?.code,
      message: foreignErr?.message,
      status: foreignErr?.getStatus?.(),
    }).toEqual({
      code: absentErr?.code,
      message: absentErr?.message,
      status: absentErr?.getStatus?.(),
    });
    const sagaForeign = await attempt(() =>
      world.sagas.get(
        world.ids.tenant,
        world.ids.decider,
        foreignSaga.id as string,
      ),
    );
    const sagaAbsent = await attempt(() =>
      world.sagas.get(world.ids.tenant, world.ids.decider, randomUUID()),
    );
    expect(sagaForeign?.code).toBe(ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND);
    expect(sagaForeign?.message).toBe(sagaAbsent?.message);
    expect(world.prisma.rows('progression_reentries')).toHaveLength(0);
  });

  it('BP-GLOBAL-AC-003 FR-001: a denial leaves through the shared filter with no tenant, leaf, learner or actor identifier in the response or the logs', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const stranger = randomUUID();
    const error = await world.decisions
      .record(world.ids.tenant, stranger, world.decisionDto(learnerId))
      .then(
        () => null,
        (e: unknown) => e,
      );
    expect(error).not.toBeNull();

    const logged: string[] = [];
    for (const level of ['log', 'warn', 'error', 'debug', 'verbose'] as const) {
      jest
        .spyOn(Logger.prototype, level)
        .mockImplementation((...args: unknown[]) => {
          logged.push(args.map(String).join(' '));
        });
    }
    let body: unknown;
    let status = 0;
    const response = {
      setHeader: jest.fn(),
      headersSent: false,
      status: (s: number) => {
        status = s;
        return { json: (b: unknown) => (body = b) };
      },
    };
    const request = {
      path: `/progression/decisions`,
      url: '/progression/decisions',
      method: 'POST',
      headers: {},
    };
    const host = {
      switchToHttp: () => ({
        getResponse: () => response,
        getRequest: () => request,
      }),
    } as unknown as ArgumentsHost;
    new HttpExceptionFilter().catch(error, host);
    jest.restoreAllMocks();

    expect(status).toBe(403);
    const everything = JSON.stringify(body) + logged.join('\n');
    for (const id of [
      world.ids.tenant,
      world.ids.school,
      world.ids.sibling,
      learnerId,
      stranger,
    ]) {
      expect(everything).not.toContain(id);
    }
    expect((body as { error: { code: string } }).error.code).toBe(
      ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    );
  });
});
