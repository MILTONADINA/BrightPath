/**
 * FR-003 (BP-AUDIT-WRITE-001): the minimum audit fact commits with each
 * protected mutation; an injected audit-write failure rolls back the whole
 * business/audit/outbox/idempotency transaction; an external effect has a
 * durable pre-attempt before initiation, and response loss keeps the original
 * identity with restricted reconciliation, never a fabricated rollback.
 */
import { buildAdversePersistenceFixture } from '../../common/fixtures/adverse-persistence/two-tenant-fixture';
import {
  createDurableProcessStore,
  injectFault,
} from '../../common/fixtures/adverse-persistence/durable-process-store';
import { ErrorCode } from '../../common/errors';
import { runAuditedTransaction } from './audit-fact-writer.helper';
import {
  runExternalEffectOnce,
  reconcilePreAttempt,
  type ExternalEffectRequest,
} from './audit-preattempt.helper';
import { AuditService } from '../audit.service';
import type { AuditFactInput } from './audit-fact.types';

function setup() {
  const f = buildAdversePersistenceFixture();
  const store = createDurableProcessStore(f);
  const scope = {
    tenantId: f.tenantA.tenantId,
    organizationId: f.tenantA.s1.organizationId,
  };
  const fact: AuditFactInput = {
    ...scope,
    factClass: 'MUTATION',
    catalogueOperationId: 'grades.record',
    intentId: 'intent-1',
    principalType: 'USER',
    principalId: f.principals.schoolAdminS1.userId,
    decision: 'ALLOWED',
    reasonCategory: 'granted',
    targetRef: 'grade:g1',
  };
  const mutate = () =>
    runAuditedTransaction(store.db as never, async (tx) => {
      const t = tx as unknown as typeof store.db;
      await t.business_records.create({
        data: { id: 'g1', tenant_id: scope.tenantId, value: '12.50' },
      });
      await t.outbox.create({
        data: { tenant_id: scope.tenantId, topic: 'grade.recorded' },
      });
      await t.idempotency_keys.create({
        data: {
          tenant_id: scope.tenantId,
          caller: 'u',
          operation: 'grades.record',
          key: 'k1',
        },
      });
      return { result: 'ok', facts: [fact] };
    });
  const counts = () => ({
    business: store.tables.business_records.rows.length,
    outbox: store.tables.outbox.rows.length,
    idempotency: store.tables.idempotency_keys.rows.length,
    facts: store.tables.audit_facts.rows.length,
  });
  return { f, store, scope, fact, mutate, counts };
}

const EMPTY = { business: 0, outbox: 0, idempotency: 0, facts: 0 };

describe('FR-003 transactional audit write', () => {
  it('commits business, outbox, idempotency and the audit fact together', async () => {
    const { mutate, counts } = setup();
    await expect(mutate()).resolves.toBe('ok');
    expect(counts()).toEqual({
      business: 1,
      outbox: 1,
      idempotency: 1,
      facts: 1,
    });
  });

  it('an injected audit-insert failure rolls the whole transaction back', async () => {
    const { store, mutate, counts } = setup();
    injectFault(store, 'audit_facts', 'create');
    await expect(mutate()).rejects.toMatchObject({
      code: ErrorCode.AUDIT_WRITE_FAILED,
    });
    expect(counts()).toEqual(EMPTY);
  });

  it.each(['business_records', 'outbox', 'idempotency_keys'] as const)(
    'a failure at the %s boundary leaves no audit fact and no partial write',
    async (table) => {
      const { store, mutate, counts } = setup();
      injectFault(store, table, 'create');
      await expect(mutate()).rejects.toThrow();
      expect(counts()).toEqual(EMPTY);
    },
  );

  it('a protected mutation that returns no audit fact cannot commit', async () => {
    const { store, counts } = setup();
    await expect(
      runAuditedTransaction(store.db as never, async (tx) => {
        await (tx as unknown as typeof store.db).business_records.create({
          data: { id: 'x' },
        });
        return { result: 1, facts: [] };
      }),
    ).rejects.toMatchObject({ code: ErrorCode.AUDIT_WRITE_FAILED });
    expect(counts()).toEqual(EMPTY);
  });

  it('AuditService.logAwait dual-write throws and rolls back the legacy row when the fact fails', async () => {
    const { store, scope, fact } = setup();
    const service = new AuditService(store.db as never);
    injectFault(store, 'audit_facts', 'create');
    await expect(
      service.logAwait(
        {
          tenantId: scope.tenantId,
          userId: null,
          action: 'UPDATE',
          resourceType: 'grade',
        },
        { fact },
      ),
    ).rejects.toThrow();
    expect(store.tables.audit_logs.rows).toHaveLength(0);
  });
});

describe('FR-003 durable pre-attempt for external effects', () => {
  function effect(scope: {
    tenantId: string;
    organizationId: string;
  }): ExternalEffectRequest {
    return {
      ...scope,
      effectId: '7d3c1f2e-0000-4000-8000-000000000001',
      intentId: 'intent-sms-1',
      operation: 'sms.send',
      principalType: 'SERVICE',
      principalId: 'worker',
    };
  }

  it('commits the pre-attempt and its fact BEFORE the effect is initiated', async () => {
    const { store, scope } = setup();
    const dispatch = jest.fn(async () => {
      expect(store.tables.audit_preattempts.rows).toEqual([
        expect.objectContaining({ state: 'PENDING' }),
      ]);
      expect(store.tables.audit_facts.rows.map((r) => r.fact_class)).toEqual([
        'EFFECT_PREATTEMPT',
      ]);
      return { kind: 'SUCCEEDED' as const, providerRef: 'prov-1' };
    });
    const res = await runExternalEffectOnce(
      store.db as never,
      effect(scope),
      dispatch,
      jest.fn(),
    );
    expect(res).toMatchObject({ state: 'SUCCEEDED', initiated: true });
    expect(store.tables.audit_facts.rows.map((r) => r.fact_class)).toEqual([
      'EFFECT_PREATTEMPT',
      'EFFECT_OUTCOME',
    ]);
  });

  it('never initiates the effect when the pre-attempt cannot be recorded', async () => {
    const { store, scope } = setup();
    injectFault(store, 'audit_facts', 'create');
    const dispatch = jest.fn();
    await expect(
      runExternalEffectOnce(
        store.db as never,
        effect(scope),
        dispatch,
        jest.fn(),
      ),
    ).rejects.toThrow();
    expect(dispatch).not.toHaveBeenCalled();
    expect(store.tables.audit_preattempts.rows).toHaveLength(0);
  });

  it('response loss keeps the identity INDETERMINATE and reconciles without re-dispatch or rollback', async () => {
    const { store, scope } = setup();
    const dispatch = jest
      .fn()
      .mockRejectedValueOnce(new Error('socket hang up'));
    const lost = await runExternalEffectOnce(
      store.db as never,
      effect(scope),
      dispatch,
      jest.fn(),
    );
    expect(lost.state).toBe('INDETERMINATE');
    const unknown = jest.fn().mockResolvedValue({ status: 'UNKNOWN' });
    const again = await runExternalEffectOnce(
      store.db as never,
      effect(scope),
      dispatch,
      unknown,
    );
    expect(again.state).toBe('INDETERMINATE');
    expect(dispatch).toHaveBeenCalledTimes(1);
    const confirmed = await reconcilePreAttempt(
      store.db as never,
      effect(scope),
      async () => ({ status: 'SUCCEEDED', providerRef: 'prov-9' }),
    );
    expect(confirmed.state).toBe('SUCCEEDED');
    expect(store.tables.audit_preattempts.rows).toHaveLength(1);
    expect(
      store.tables.audit_preattempts.rows.map((r) => r.state),
    ).not.toContain('ROLLED_BACK');
  });

  it('an effect whose outcome fact fails to commit is reported INDETERMINATE, not success', async () => {
    const { store, scope } = setup();
    const dispatch = jest.fn(async () => {
      injectFault(store, 'audit_facts', 'create');
      return { kind: 'SUCCEEDED' as const };
    });
    const res = await runExternalEffectOnce(
      store.db as never,
      effect(scope),
      dispatch,
      jest.fn(),
    );
    expect(res.state).toBe('INDETERMINATE');
    expect(store.tables.audit_preattempts.rows[0].state).toBe('PENDING');
  });

  it('an effect identity bound to another intent is refused', async () => {
    const { store, scope } = setup();
    await runExternalEffectOnce(
      store.db as never,
      effect(scope),
      async () => ({ kind: 'SUCCEEDED' }),
      jest.fn(),
    );
    const other = { ...effect(scope), intentId: 'intent-other' };
    await expect(
      runExternalEffectOnce(store.db as never, other, jest.fn(), jest.fn()),
    ).rejects.toMatchObject({ code: ErrorCode.AUDIT_EFFECT_IDENTITY_CONFLICT });
  });
});
