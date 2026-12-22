import { Logger } from '@nestjs/common';
import { SecurityGovernedConfigurationService } from './security-governed-configuration.service';
import { FacilitySafetyDecisionService } from './facility-safety-decision.service';
import {
  ACTOR,
  DECISION_ID,
  NEXT_ID,
  NOW,
  ORDER_ID,
  TYPE_ID,
  decision,
  lifecycleFixture,
  publication,
} from './security-governed-lifecycle.spec-helper';
import {
  OTHER_TENANT,
  SCHOOL_B,
  actorOf,
  seedProfile,
} from './security-ops-fake-db.spec-helper';

const response = (code: string) => ({ response: { code } });

describe('J132 governed work-order type publication', () => {
  it('publishes immutable versions, replays one intent, and binds old/new closures to their own version', async () => {
    const f = lifecycleFixture();
    const first = await f.configuration.publishWorkOrderType(
      ACTOR,
      publication,
      NOW,
    );
    expect(first.publication).toMatchObject({
      version: 1,
      created_by: ACTOR.userId,
    });
    expect(first.replayed).toBe(false);
    expect(
      await f.configuration.publishWorkOrderType(ACTOR, publication, NOW),
    ).toMatchObject({ replayed: true, publication: { id: TYPE_ID } });
    await f.createOrder();
    await f.orders.assign(
      ACTOR,
      ORDER_ID,
      { intent_id: NEXT_ID, assignee_id: ACTOR.userId },
      NOW,
    );
    await f.configuration.publishWorkOrderType(
      ACTOR,
      {
        ...publication,
        id: NEXT_ID,
        expectedVersion: 1,
        requiredEvidenceKinds: ['certificate'],
      },
      NOW,
    );
    expect(f.db.rows('facility_work_order_types')).toHaveLength(2);
    expect(
      f.db.rows('facility_work_order_types')[0].required_evidence_kinds,
    ).toEqual(['photo']);
    const closed = await f.orders.complete(
      ACTOR,
      ORDER_ID,
      {
        intent_id: DECISION_ID,
        evidence: [{ kind: 'photo', reference: 'evidence-1' }],
      },
      NOW,
    );
    expect(closed).toMatchObject({
      status: 'completed',
      site_safety: 'not_decided',
    });
    const newerId = '30000000-0000-4000-8000-000000000002';
    await f.orders.create(
      ACTOR,
      {
        id: newerId,
        type_code: 'repair',
        title: 'Repair',
        location_label: 'Block B',
      },
      NOW,
    );
    await f.orders.assign(
      ACTOR,
      newerId,
      {
        intent_id: '60000000-0000-4000-8000-000000000001',
        assignee_id: ACTOR.userId,
      },
      NOW,
    );
    await expect(
      f.orders.complete(
        ACTOR,
        newerId,
        {
          intent_id: TYPE_ID,
          evidence: [{ kind: 'photo', reference: 'evidence-2' }],
        },
        NOW,
      ),
    ).rejects.toMatchObject({ code: 'FACILITY.WORK_ORDER.EVIDENCE_REQUIRED' });
    expect(
      f.db.rows('facility_work_orders').map((row) => row.type_version),
    ).toEqual([1, 2]);
    const receipts = f.db
      .rows('audit_logs')
      .filter((row) => row.action === 'facility.workorder_type.publish');
    expect(receipts).toHaveLength(2);
    expect(receipts[0].changes).toMatchObject({
      authority_reference: 'school-appointment-1',
    });
    expect(f.db.rows('facility_work_order_safety_decisions')).toHaveLength(0);
  });

  it('refuses stale base, conflicting retry and impersonation of a legacy row', async () => {
    const f = lifecycleFixture();
    await f.configuration.publishWorkOrderType(ACTOR, publication, NOW);
    await expect(
      f.configuration.publishWorkOrderType(
        ACTOR,
        { ...publication, id: NEXT_ID },
        NOW,
      ),
    ).rejects.toMatchObject(response('SECURITY_LIFECYCLE_STALE_OR_REUSED'));
    await expect(
      f.configuration.publishWorkOrderType(
        ACTOR,
        { ...publication, requiredEvidenceKinds: ['certificate'] },
        NOW,
      ),
    ).rejects.toMatchObject(response('SECURITY_LIFECYCLE_STALE_OR_REUSED'));
    f.db.seed('facility_work_order_types', {
      ...f.db.rows('facility_work_order_types')[0],
      id: NEXT_ID,
      type_code: 'legacy',
    });
    await expect(
      f.configuration.publishWorkOrderType(
        ACTOR,
        { ...publication, id: NEXT_ID, typeCode: 'legacy' },
        NOW,
      ),
    ).rejects.toMatchObject(response('SECURITY_LIFECYCLE_STALE_OR_REUSED'));
  });

  it.each([
    { id: 'invalid' },
    { typeCode: 'Repair' },
    { expectedVersion: -1 },
    { expectedVersion: 1.5 },
    { expectedVersion: 2147483647 },
    { requiredEvidenceKinds: [] },
    { requiredEvidenceKinds: ['INVALID'] },
    { requiredEvidenceKinds: ['photo', 'photo'] },
    {
      requiredEvidenceKinds: Array.from({ length: 31 }, (_, i) => `kind_${i}`),
    },
  ])('rejects malformed configuration before an effect: %j', async (change) => {
    const f = lifecycleFixture();
    await expect(
      f.configuration.publishWorkOrderType(
        ACTOR,
        { ...publication, ...change },
        NOW,
      ),
    ).rejects.toMatchObject(response('SECURITY_LIFECYCLE_INVALID'));
    expect(f.db.writtenTables()).toEqual([]);
  });

  it('serializes competing publishers and fails atomically on an unavailable audit writer', async () => {
    const f = lifecycleFixture();
    const results = await Promise.allSettled([
      f.configuration.publishWorkOrderType(ACTOR, publication, NOW),
      f.configuration.publishWorkOrderType(
        ACTOR,
        { ...publication, id: NEXT_ID },
        NOW,
      ),
    ]);
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected']);
    expect(f.db.rows('facility_work_order_types')).toHaveLength(1);
    const g = lifecycleFixture();
    Object.assign(g.db, {
      audit_logs: {
        create: async () => {
          throw new Error('audit unavailable');
        },
      },
    });
    await expect(
      g.configuration.publishWorkOrderType(ACTOR, publication, NOW),
    ).rejects.toThrow('audit unavailable');
    expect(g.db.rows('facility_work_order_types')).toHaveLength(0);
  });
});

describe('J133 separately authorized append-only safety decisions', () => {
  it('writes and reads back a separate decision, retries once and appends a correction without changing closure', async () => {
    const f = lifecycleFixture();
    await f.configuration.publishWorkOrderType(ACTOR, publication, NOW);
    await f.createOrder();
    expect(await f.orders.get(ACTOR, ORDER_ID)).toMatchObject({
      status: 'open',
      site_safety: 'not_decided',
    });
    expect(await f.safety.record(ACTOR, decision, NOW)).toMatchObject({
      replayed: false,
      decision: {
        authority_reference: 'school-appointment-1',
        decided_by: ACTOR.userId,
      },
    });
    expect(await f.safety.record(ACTOR, decision, NOW)).toMatchObject({
      replayed: true,
      decision: { id: DECISION_ID },
    });
    expect(await f.orders.get(ACTOR, ORDER_ID)).toMatchObject({
      status: 'open',
      site_safety: 'decided_safe',
    });
    await f.safety.record(
      ACTOR,
      {
        ...decision,
        id: NEXT_ID,
        supersedesId: DECISION_ID,
        decision: 'not_safe',
      },
      new Date(NOW.getTime() + 1),
    );
    expect(await f.orders.get(ACTOR, ORDER_ID)).toMatchObject({
      status: 'open',
      site_safety: 'decided_not_safe',
    });
    expect(f.db.rows('facility_work_order_safety_decisions')).toHaveLength(2);
    expect(f.db.rows('facility_work_order_safety_decisions')[0].decision).toBe(
      'site_safe',
    );
    expect(
      f.db
        .rows('audit_logs')
        .filter((row) => row.action === 'facility.workorder.safety.record'),
    ).toHaveLength(2);
  });

  it('refuses stale corrections, tied timestamps, conflicting retries, and foreign or absent orders', async () => {
    const f = lifecycleFixture();
    await f.configuration.publishWorkOrderType(ACTOR, publication, NOW);
    await f.createOrder();
    await f.safety.record(ACTOR, decision, NOW);
    for (const change of [
      { id: NEXT_ID },
      { id: NEXT_ID, supersedesId: DECISION_ID },
      { decision: 'not_safe' as const },
    ]) {
      await expect(
        f.safety.record(ACTOR, { ...decision, ...change }, NOW),
      ).rejects.toMatchObject(response('SECURITY_LIFECYCLE_STALE_OR_REUSED'));
    }
    for (const actor of [
      actorOf(ACTOR.userId, SCHOOL_B),
      actorOf(ACTOR.userId, ACTOR.schoolId, OTHER_TENANT),
    ]) {
      // The source is scoped, and school membership independently fails closed.
      await expect(f.safety.record(actor, decision, NOW)).rejects.toMatchObject(
        response('SECURITY_LIFECYCLE_AUTHORITY_REQUIRED'),
      );
    }
    await expect(
      f.safety.record(ACTOR, { ...decision, workOrderId: NEXT_ID }, NOW),
    ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
    expect(f.db.rows('facility_work_order_safety_decisions')).toHaveLength(1);
  });

  it.each([
    { id: 'invalid' },
    { workOrderId: 'invalid' },
    { supersedesId: 'invalid' },
  ])('validates safety identity fields: %j', async (change) => {
    const f = lifecycleFixture();
    await expect(
      f.safety.record(ACTOR, { ...decision, ...change }, NOW),
    ).rejects.toMatchObject(response('SECURITY_LIFECYCLE_INVALID'));
  });

  it('rejects an invalid decision at the non-HTTP boundary', async () => {
    const f = lifecycleFixture();
    await expect(
      f.safety.record(
        ACTOR,
        { ...decision, decision: 'complete' as never },
        NOW,
      ),
    ).rejects.toMatchObject(response('SECURITY_LIFECYCLE_INVALID'));
  });

  it('rolls back a safety decision if its required audit write fails', async () => {
    const f = lifecycleFixture();
    await f.configuration.publishWorkOrderType(ACTOR, publication, NOW);
    await f.createOrder();
    Object.assign(f.db, {
      audit_logs: {
        create: async () => {
          throw new Error('audit unavailable');
        },
      },
    });
    await expect(f.safety.record(ACTOR, decision, NOW)).rejects.toThrow(
      'audit unavailable',
    );
    expect(f.db.rows('facility_work_order_safety_decisions')).toEqual([]);
    expect(await f.orders.get(ACTOR, ORDER_ID)).toMatchObject({
      site_safety: 'not_decided',
    });
  });
});

describe('current, independently appointed school authority', () => {
  it.each([
    { tenantId: OTHER_TENANT },
    { schoolId: SCHOOL_B },
    { principalId: NEXT_ID },
    { operation: 'security.entry_procedure.publish' as const },
    { appointedBy: ACTOR.userId },
    { appointedBy: 'invalid' },
    { authorityReference: 'https://example.test' },
    { effectiveFrom: new Date('2027-01-01') },
    { effectiveTo: NOW },
    { effectiveTo: new Date('invalid') },
  ])('denies both writers with no effect for %j', async (grant) => {
    const f = lifecycleFixture();
    f.overrideGrant(grant);
    await expect(
      f.configuration.publishWorkOrderType(ACTOR, publication, NOW),
    ).rejects.toMatchObject(response('SECURITY_LIFECYCLE_AUTHORITY_REQUIRED'));
    await expect(f.safety.record(ACTOR, decision, NOW)).rejects.toMatchObject(
      response('SECURITY_LIFECYCLE_AUTHORITY_REQUIRED'),
    );
    expect(f.db.writtenTables()).toEqual([]);
  });

  it('denies revoked authority even for an otherwise identical retry', async () => {
    const f = lifecycleFixture();
    await f.configuration.publishWorkOrderType(ACTOR, publication, NOW);
    await f.createOrder();
    await f.safety.record(ACTOR, decision, NOW);
    f.revokeGrant();
    await expect(
      f.configuration.publishWorkOrderType(ACTOR, publication, NOW),
    ).rejects.toMatchObject(response('SECURITY_LIFECYCLE_AUTHORITY_REQUIRED'));
    await expect(f.safety.record(ACTOR, decision, NOW)).rejects.toMatchObject(
      response('SECURITY_LIFECYCLE_AUTHORITY_REQUIRED'),
    );
    expect(f.db.rows('facility_work_order_types')).toHaveLength(1);
    expect(f.db.rows('facility_work_order_safety_decisions')).toHaveLength(1);
  });

  it('fails visibly without a bound authority source and refuses undecided lifecycles', async () => {
    const f = lifecycleFixture();
    const configuration = new SecurityGovernedConfigurationService(
      f.db as never,
    );
    const safety = new FacilitySafetyDecisionService(f.db as never);
    await expect(
      configuration.publishWorkOrderType(ACTOR, publication, NOW),
    ).rejects.toMatchObject(
      response('SECURITY_LIFECYCLE_AUTHORITY_NOT_AVAILABLE'),
    );
    await expect(safety.record(ACTOR, decision, NOW)).rejects.toMatchObject(
      response('SECURITY_LIFECYCLE_AUTHORITY_NOT_AVAILABLE'),
    );
    for (const [operation, code] of [
      [
        () => configuration.publishVisitorProcedure(),
        'SECURITY_ENTRY_PROCEDURE_LAWFUL_POLICY_NOT_AVAILABLE',
      ],
      [
        () => configuration.issueOrRevokeRoundAssignment(),
        'SECURITY_ROUND_ASSIGNMENT_LIFECYCLE_NOT_AVAILABLE',
      ],
      [
        () => configuration.publishRetentionPolicy(),
        'SECURITY_RETENTION_POLICY_OWNER_DECISION_REQUIRED',
      ],
    ] as const) {
      try {
        operation();
        throw new Error('expected refusal');
      } catch (error) {
        expect(error).toMatchObject(response(code));
      }
    }
    expect(f.db.writtenTables()).toEqual([]);
  });
});

const MEMBER_B = '10000000-0000-4000-8000-000000000003';

describe('governed writers: isolation, actor binding, locking and denial log', () => {
  it('gives another school or tenant its own version chain and leaves the first untouched', async () => {
    const f = lifecycleFixture();
    await f.configuration.publishWorkOrderType(ACTOR, publication, NOW);
    const first = structuredClone(f.db.rows('facility_work_order_types')[0]);
    const foreign = [
      actorOf(MEMBER_B, SCHOOL_B),
      // Same school id in another tenant: only the tenant predicate differs.
      actorOf(MEMBER_B, ACTOR.schoolId, OTHER_TENANT),
    ];
    for (const [index, actor] of foreign.entries()) {
      seedProfile(f.db, actor.userId, actor.schoolId, actor.tenantId);
      expect(
        (
          await f.configuration.publishWorkOrderType(
            actor,
            { ...publication, id: index ? NEXT_ID : DECISION_ID },
            NOW,
          )
        ).publication,
      ).toMatchObject({
        version: 1,
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
      });
    }
    expect(f.db.rows('facility_work_order_types')[0]).toEqual(first);
  });

  it('writes nothing when another school or tenant appointee decides on this order', async () => {
    const f = lifecycleFixture();
    await f.configuration.publishWorkOrderType(ACTOR, publication, NOW);
    await f.createOrder();
    for (const actor of [
      actorOf(MEMBER_B, SCHOOL_B),
      actorOf(MEMBER_B, ACTOR.schoolId, OTHER_TENANT),
    ]) {
      seedProfile(f.db, actor.userId, actor.schoolId, actor.tenantId);
      await expect(f.safety.record(actor, decision, NOW)).rejects.toMatchObject(
        { code: 'SECURITY.RECORD.NOT_FOUND' },
      );
    }
    expect(f.db.rows('facility_work_order_safety_decisions')).toEqual([]);
    expect(f.db.rows('audit_logs')).toHaveLength(2);
  });

  it('predicates tenant and school on every read of both writers', async () => {
    const f = lifecycleFixture();
    await f.configuration.publishWorkOrderType(ACTOR, publication, NOW);
    await f.configuration.publishWorkOrderType(ACTOR, publication, NOW);
    await f.createOrder();
    const from = f.db.calls.length;
    await f.safety.record(ACTOR, decision, NOW);
    await f.safety.record(ACTOR, decision, NOW);
    const reads = [
      ...f.db.calls
        .slice(0, from)
        .filter((call) => call.table === 'facility_work_order_types'),
      ...f.db.calls.slice(from),
    ].filter((call) => call.op === 'findFirst' || call.op === 'findMany');
    expect([...new Set(reads.map((call) => call.table))]).toEqual(
      expect.arrayContaining([
        'profiles',
        'facility_work_order_types',
        'facility_work_order_safety_decisions',
        'audit_logs',
      ]),
    );
    for (const call of reads)
      expect(call.args.where).toMatchObject({
        tenant_id: ACTOR.tenantId,
        [call.table === 'audit_logs' ? 'school_id' : 'organization_id']:
          ACTOR.schoolId,
      });
  });

  it('refuses a replay of the same id by another appointed member', async () => {
    const f = lifecycleFixture();
    await f.configuration.publishWorkOrderType(ACTOR, publication, NOW);
    await f.createOrder();
    await f.safety.record(ACTOR, decision, NOW);
    const other = actorOf(MEMBER_B);
    seedProfile(f.db, other.userId);
    await expect(
      f.configuration.publishWorkOrderType(other, publication, NOW),
    ).rejects.toMatchObject(response('SECURITY_LIFECYCLE_STALE_OR_REUSED'));
    await expect(f.safety.record(other, decision, NOW)).rejects.toMatchObject(
      response('SECURITY_LIFECYCLE_STALE_OR_REUSED'),
    );
  });

  it.each(['assignee_id', 'completed_by'])(
    'refuses a safety decision by the order %s',
    async (column) => {
      const f = lifecycleFixture();
      await f.configuration.publishWorkOrderType(ACTOR, publication, NOW);
      await f.createOrder();
      f.db.rows('facility_work_orders')[0][column] = ACTOR.userId;
      await expect(f.safety.record(ACTOR, decision, NOW)).rejects.toMatchObject(
        response('SECURITY_LIFECYCLE_SELF_DECISION'),
      );
      expect(f.db.rows('facility_work_order_safety_decisions')).toEqual([]);
    },
  );

  it('refuses a later decision that does not name the latest one', async () => {
    const f = lifecycleFixture();
    await f.configuration.publishWorkOrderType(ACTOR, publication, NOW);
    await f.createOrder();
    await f.safety.record(ACTOR, decision, NOW);
    await expect(
      f.safety.record(
        ACTOR,
        { ...decision, id: NEXT_ID },
        new Date(NOW.getTime() + 1),
      ),
    ).rejects.toMatchObject(response('SECURITY_LIFECYCLE_STALE_OR_REUSED'));
    expect(f.db.rows('facility_work_order_safety_decisions')).toHaveLength(1);
  });

  it('refuses a publication by an appointee who is not a member of the school', async () => {
    const f = lifecycleFixture();
    await expect(
      f.configuration.publishWorkOrderType(actorOf(MEMBER_B), publication, NOW),
    ).rejects.toMatchObject(response('SECURITY_LIFECYCLE_AUTHORITY_REQUIRED'));
    expect(f.db.writtenTables()).toEqual([]);
  });

  it('serializes both writers on the tenant and school lock', async () => {
    const f = lifecycleFixture();
    const raw = jest.spyOn(f.db, '$executeRaw');
    await f.configuration.publishWorkOrderType(ACTOR, publication, NOW);
    await f.createOrder();
    raw.mockClear();
    await f.safety.record(ACTOR, decision, NOW);
    await f.configuration.publishWorkOrderType(ACTOR, publication, NOW);
    const key = `security-governed-lifecycle:${JSON.stringify([ACTOR.tenantId, ACTOR.schoolId])}`;
    expect(
      raw.mock.calls.map(
        (call) => (call[0] as { values: unknown[] }).values[0],
      ),
    ).toEqual([key, key]);
  });

  it('logs a denied lifecycle authority without any identifier or command content', async () => {
    const f = lifecycleFixture();
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    f.revokeGrant();
    await expect(
      f.configuration.publishWorkOrderType(ACTOR, publication, NOW),
    ).rejects.toMatchObject(response('SECURITY_LIFECYCLE_AUTHORITY_REQUIRED'));
    expect(warn.mock.calls).toEqual([
      ['Security lifecycle denied: facility.workorder_type.publish'],
    ]);
    warn.mockRestore();
  });
});
