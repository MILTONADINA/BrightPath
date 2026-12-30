/**
 * US-15.1 — Commit audit facts atomically and keep them tamper-evident.
 * Scenarios: BP-AUDIT-WRITE-AC-001, BP-BLUEPRINT-0068-R02/R03-AC-001,
 * BP-BLUEPRINT-0140-R01/R02-AC-001, BP-BLUEPRINT-0431-AC-001,
 * BP-BLUEPRINT-0593-R01-AC-001, BP-AUDIT-EXPORT-AC-001.
 */
import { buildAdversePersistenceFixture } from '../../common/fixtures/adverse-persistence/two-tenant-fixture';
import {
  createDurableProcessStore,
  injectFault,
} from '../../common/fixtures/adverse-persistence/durable-process-store';
import { DURABLE_PROCESS_AUDIT_GRANTS } from '../../common/capabilities/durable-process-audit.capabilities';
import { ErrorCode } from '../../common/errors';
import {
  appendAuditFact,
  runAuditedTransaction,
} from './audit-fact-writer.helper';
import { runExternalEffectOnce } from './audit-preattempt.helper';
import { verifyTenantChain } from './audit-chain-verifier.helper';
import { AuditEventsService } from './audit-events.service';
import type { AuditFactInput } from './audit-fact.types';

function world() {
  const f = buildAdversePersistenceFixture();
  const store = createDurableProcessStore(f);
  const s2 = f.tenantB.s2;
  const fact = (
    n: number,
    extra: Partial<AuditFactInput> = {},
  ): AuditFactInput => ({
    tenantId: s2.tenantId,
    organizationId: s2.organizationId,
    factClass: 'MUTATION',
    catalogueOperationId: 'grades.record',
    intentId: `i-${n}`,
    principalType: 'USER',
    principalId: f.principals.schoolAdminS2.userId,
    decision: 'ALLOWED',
    reasonCategory: 'granted',
    purpose: 'assessment',
    policyVersion: 'grading@3',
    targetRef: `grade:${n}`,
    ...extra,
  });
  return { f, store, s2, fact };
}

describe('US-15.1 audit facts are atomic and tamper-evident', () => {
  describe('BP-AUDIT-WRITE-AC-001 / BP-BLUEPRINT-0431-AC-001: injected audit failure at each boundary', () => {
    const boundaries = [
      ['before the business write', 'business_records'],
      ['between the business write and the outbox', 'outbox'],
      ['at the audit insert itself', 'audit_facts'],
    ] as const;
    it.each(boundaries)(
      '%s rolls back the whole transaction',
      async (_label, table) => {
        const { store, fact } = world();
        injectFault(store, table, 'create');
        await expect(
          runAuditedTransaction(store.db as never, async (tx) => {
            const t = tx as unknown as typeof store.db;
            await t.business_records.create({ data: { id: 'g1' } });
            await t.outbox.create({ data: { topic: 'grade.recorded' } });
            await t.idempotency_keys.create({
              data: { tenant_id: 't', caller: 'c', operation: 'o', key: 'k' },
            });
            return { result: true, facts: [fact(1)] };
          }),
        ).rejects.toThrow();
        for (const t of [
          'business_records',
          'outbox',
          'idempotency_keys',
          'audit_facts',
        ] as const) {
          expect(store.tables[t].rows).toHaveLength(0);
        }
      },
    );

    it('before an external effect: no pre-attempt, no initiation', async () => {
      const { store, s2 } = world();
      injectFault(store, 'audit_preattempts', 'create');
      const dispatch = jest.fn();
      await expect(
        runExternalEffectOnce(
          store.db as never,
          {
            tenantId: s2.tenantId,
            organizationId: s2.organizationId,
            effectId: 'e1',
            intentId: 'i',
            operation: 'sms.send',
            principalType: 'SERVICE',
            principalId: null,
          },
          dispatch,
          jest.fn(),
        ),
      ).rejects.toThrow();
      expect(dispatch).not.toHaveBeenCalled();
    });

    it('after initiation with the response lost: the pre-attempt is retained and never relabelled', async () => {
      const { store, s2 } = world();
      const req = {
        tenantId: s2.tenantId,
        organizationId: s2.organizationId,
        effectId: 'e2',
        intentId: 'i',
        operation: 'sms.send',
        principalType: 'SERVICE' as const,
        principalId: null,
      };
      const res = await runExternalEffectOnce(
        store.db as never,
        req,
        async () => {
          throw new Error('timeout');
        },
        jest.fn(),
      );
      expect(res.state).toBe('INDETERMINATE');
      expect(store.tables.audit_preattempts.rows[0]).toMatchObject({
        effect_id: 'e2',
        state: 'INDETERMINATE',
      });
      expect(
        store.tables.audit_facts.rows.map((r) => r.reason_category),
      ).toEqual(['effect_pending', 'effect_indeterminate']);
    });
  });

  describe('BP-BLUEPRINT-0140: allowed and denied operations are audited by category, scope, purpose and policy version', () => {
    const grants = DURABLE_PROCESS_AUDIT_GRANTS as unknown as Record<
      string,
      { roles: string[]; scope: string }
    >;
    const saved = { ...grants['audit.events.search.school'] };
    afterEach(() => {
      grants['audit.events.search.school'] = saved;
    });

    it('denied by default (OWNER-GRANT-001): the denial is itself recorded and nothing is released', async () => {
      const { f, store, s2 } = world();
      const service = new AuditEventsService(store.db as never);
      const caller = {
        principalId: f.principals.schoolAdminS2.userId,
        tenantId: s2.tenantId,
        operator: false,
        roleRows: [
          { role: 'school_admin', organization_id: s2.organizationId },
        ],
        organizationIds: [s2.organizationId],
      };
      await expect(service.search(caller, {})).rejects.toMatchObject({
        code: ErrorCode.AUDIT_CAPABILITY_DENIED,
      });
      expect(store.tables.audit_facts.rows).toEqual([
        expect.objectContaining({
          fact_class: 'ACCESS_AUDIT',
          decision: 'DENIED',
          organization_id: s2.organizationId,
        }),
      ]);
    });

    it('when granted: own school only, metadata only, and the read is recorded as an access fact', async () => {
      const { f, store, s2, fact } = world();
      grants['audit.events.search.school'] = {
        roles: ['school_admin'],
        scope: 'SCHOOL',
      };
      await store.db.$transaction((tx) =>
        appendAuditFact(tx as never, fact(1)),
      );
      await store.db.$transaction((tx) =>
        appendAuditFact(tx as never, {
          ...fact(2),
          organizationId: f.tenantB.s3.organizationId,
          decision: 'DENIED',
          reasonCategory: 'scope_mismatch',
        }),
      );
      const service = new AuditEventsService(store.db as never);
      const caller = {
        principalId: f.principals.schoolAdminS2.userId,
        tenantId: s2.tenantId,
        operator: false,
        roleRows: [
          { role: 'school_admin', organization_id: s2.organizationId },
        ],
        organizationIds: [s2.organizationId],
      };
      const page = await service.search(caller, { limit: 25 });
      expect(page.data).toHaveLength(1);
      expect(page.data[0]).toMatchObject({
        organization_id: s2.organizationId,
        reason_category: 'granted',
        purpose: 'assessment',
        policy_version: 'grading@3',
      });
      expect(page.data[0]).not.toHaveProperty('hash');
      expect(page.data[0]).not.toHaveProperty('prev_hash');
      expect(store.tables.audit_facts.rows.at(-1)).toMatchObject({
        fact_class: 'ACCESS_AUDIT',
        decision: 'ALLOWED',
        catalogue_operation_id: 'audit.events.search',
      });
    });

    it('when the access fact cannot be recorded, no audit data is released', async () => {
      const { f, store, s2 } = world();
      grants['audit.events.search.school'] = {
        roles: ['school_admin'],
        scope: 'SCHOOL',
      };
      injectFault(store, 'audit_facts', 'create');
      const service = new AuditEventsService(store.db as never);
      const caller = {
        principalId: f.principals.schoolAdminS2.userId,
        tenantId: s2.tenantId,
        operator: false,
        roleRows: [
          { role: 'school_admin', organization_id: s2.organizationId },
        ],
        organizationIds: [s2.organizationId],
      };
      await expect(service.search(caller, {})).rejects.toMatchObject({
        code: ErrorCode.AUDIT_WRITE_FAILED,
      });
    });

    it('a raw protected payload is refused from a fact', async () => {
      const { store, fact } = world();
      await expect(
        store.db.$transaction((tx) =>
          appendAuditFact(
            tx as never,
            fact(1, { targetRef: 'Bearer eyJabc.def' }),
          ),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.AUDIT_FACT_PAYLOAD_REJECTED });
    });
  });

  it('BP-BLUEPRINT-0593-R01-AC-001: correct a grade, delete the original audit value -> integrity fails', async () => {
    const { store, s2, fact } = world();
    const original = await store.db.$transaction((tx) =>
      appendAuditFact(tx as never, fact(1)),
    );
    await store.db.$transaction((tx) =>
      appendAuditFact(
        tx as never,
        fact(1, {
          factClass: 'CORRECTION',
          correctsId: original.audit_event_id,
          outcomeVersion: 2,
          reasonCategory: 'grade_corrected',
        }),
      ),
    );
    expect(
      (
        await verifyTenantChain(
          store.db as never,
          s2.tenantId,
          BigInt(1),
          BigInt(2),
        )
      ).verified,
    ).toBe(true);
    store.tables.audit_facts.rows.splice(0, 1);
    const result = await verifyTenantChain(
      store.db as never,
      s2.tenantId,
      BigInt(1),
      BigInt(2),
    );
    expect(result.verified).toBe(false);
  });

  it('BP-AUDIT-EXPORT-AC-001: a restored backup that was truncated is detected against its checkpoint', async () => {
    const { f, store, s2, fact } = world();
    const rows = [];
    for (let n = 1; n <= 4; n++)
      rows.push(
        await store.db.$transaction((tx) =>
          appendAuditFact(tx as never, fact(n)),
        ),
      );
    const backup = createDurableProcessStore(f);
    backup.tables.audit_facts.rows = store.tables.audit_facts
      .snapshot()
      .slice(0, 3);
    const result = await verifyTenantChain(
      backup.db as never,
      s2.tenantId,
      BigInt(1),
      BigInt(4),
      { sequence: BigInt(4), hash: rows[3].hash },
    );
    expect(result.first_divergence?.kind).toBe('CHECKPOINT_MISMATCH');
  });
});
