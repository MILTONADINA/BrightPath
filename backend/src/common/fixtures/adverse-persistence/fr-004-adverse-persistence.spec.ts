/**
 * FR-004 (BP-BLUEPRINT-0074-001 / BP-BLUEPRINT-0074-AC-001): removing each
 * applicable predicate, namespace constraint, decimal/date conversion,
 * compare-and-set and history link makes independently built two-tenant and
 * sibling-school cases fail before restoration passes.
 */
import { Prisma } from '@prisma/client';
import {
  buildAdversePersistenceFixture,
  type AdversePersistenceFixture,
} from './two-tenant-fixture';
import { createDurableProcessStore } from './durable-process-store';
import { matchesWhere } from './in-memory-store';
import {
  mustHold,
  proveByMutation,
  type MutationProofCase,
} from './mutation-proof.harness';
import {
  appendAuditFact,
  DEFAULT_AUDIT_CHAIN_DEPS,
  type AuditChainDeps,
} from '../../../audit/integrity/audit-fact-writer.helper';
import {
  DEFAULT_AUDIT_VERIFIER_DEPS,
  verifyTenantChain,
  type AuditVerifierDeps,
} from '../../../audit/integrity/audit-chain-verifier.helper';
import {
  canonicalAuditValue,
  computeAuditFactHash,
  type AuditValueCanonicalizer,
} from '../../../audit/integrity/audit-fact-canonical.helper';
import {
  buildAuditEventsWhere,
  type AuditEventsScope,
} from '../../../audit/integrity/audit-events-scope.helper';
import {
  claimExpiredGeneration,
  completeLease,
  DEFAULT_LEASE_DEPS,
  type LeaseDeps,
} from '../../../queues/durable-lease/durable-lease.helper';
import type {
  AuditFactInput,
  AuditFactRow,
} from '../../../audit/integrity/audit-fact.types';

const input = (
  tenantId: string,
  organizationId: string | null,
  n: number,
  extra: Partial<AuditFactInput> = {},
): AuditFactInput => ({
  tenantId,
  organizationId,
  factClass: 'MUTATION',
  catalogueOperationId: 'grades.record',
  intentId: `i-${n}`,
  principalType: 'USER',
  principalId: 'u',
  decision: 'ALLOWED',
  reasonCategory: 'granted',
  targetRef: `grade:${n}`,
  ...extra,
});

async function append(
  store: ReturnType<typeof createDurableProcessStore>,
  i: AuditFactInput,
  deps?: AuditChainDeps,
) {
  return store.db.$transaction((tx) => appendAuditFact(tx as never, i, deps));
}

type WhereBuilder = (scope: AuditEventsScope) => Record<string, unknown>;
const predicateCase: MutationProofCase<WhereBuilder> = {
  id: 'audit-events-scope-predicates',
  guarantee: 'PREDICATE',
  real: (scope) => buildAuditEventsWhere(scope, {}) as Record<string, unknown>,
  mutants: {
    'drop tenant predicate': (scope) => {
      const { tenant_id: _t, ...rest } = buildAuditEventsWhere(
        scope,
        {},
      ) as Record<string, unknown>;
      return rest;
    },
    'drop school predicate': (scope) => {
      const { organization_id: _o, ...rest } = buildAuditEventsWhere(
        scope,
        {},
      ) as Record<string, unknown>;
      return rest;
    },
  },
  check: async (build, fx: AdversePersistenceFixture) => {
    const store = createDurableProcessStore(fx);
    for (const s of [fx.tenantA.s1, fx.tenantB.s2, fx.tenantB.s3])
      await append(store, input(s.tenantId, s.organizationId, 1));
    for (const pair of fx.isolationPairs) {
      const where = build({
        tenantId: pair.own.tenantId,
        organizationId: pair.own.organizationId,
        operator: false,
      });
      const visible = store.tables.audit_facts.rows.filter((r) =>
        matchesWhere(r, where),
      );
      mustHold(
        visible.length === 1 &&
          visible[0].organization_id === pair.own.organizationId,
        pair.name,
      );
      // Operator scope over one tenant: no school predicate, so only the tenant predicate isolates.
      const tenantWhere = build({
        tenantId: pair.own.tenantId,
        organizationId: null,
        operator: true,
      });
      const tenantVisible = store.tables.audit_facts.rows.filter((r) =>
        matchesWhere(r, tenantWhere),
      );
      mustHold(
        tenantVisible.length > 0 &&
          tenantVisible.every((r) => r.tenant_id === pair.own.tenantId),
        `${pair.name} (tenant scope)`,
      );
    }
  },
};

const namespaceCase: MutationProofCase<AuditChainDeps> = {
  id: 'audit-chain-per-tenant-namespace',
  guarantee: 'NAMESPACE_CONSTRAINT',
  real: DEFAULT_AUDIT_CHAIN_DEPS,
  mutants: {
    'chain head across all tenants': {
      ...DEFAULT_AUDIT_CHAIN_DEPS,
      headWhere: () => ({}),
    },
  },
  check: async (deps, fx) => {
    const store = createDurableProcessStore(fx);
    for (let n = 1; n <= 3; n++) {
      await append(
        store,
        input(fx.tenantA.tenantId, fx.tenantA.s1.organizationId, n),
        deps,
      );
      await append(
        store,
        input(fx.tenantB.tenantId, fx.tenantB.s2.organizationId, n),
        deps,
      );
    }
    for (const t of [fx.tenantA.tenantId, fx.tenantB.tenantId]) {
      const r = await verifyTenantChain(
        store.db as never,
        t,
        BigInt(1),
        BigInt(3),
        undefined,
      );
      mustHold(
        r.verified && r.facts_checked === 3,
        `tenant chain ${t === fx.tenantA.tenantId ? 'A' : 'B'} self-contained`,
      );
    }
  },
};

const conversionCase: MutationProofCase<AuditValueCanonicalizer> = {
  id: 'audit-hash-lossless-conversion',
  guarantee: 'DECIMAL_DATE_CONVERSION',
  real: canonicalAuditValue,
  mutants: {
    'bigint/decimal via Number': (v) =>
      typeof v === 'bigint' || Prisma.Decimal.isDecimal(v)
        ? String(Number(String(v)))
        : canonicalAuditValue(v),
    'date-only rendering': (v) =>
      v instanceof Date ? v.toISOString().slice(0, 10) : canonicalAuditValue(v),
  },
  check: (canon, fx) => {
    const base = {
      audit_event_id: 'e',
      tenant_id: fx.tenantA.tenantId,
      organization_id: fx.tenantA.s1.organizationId,
      sequence: BigInt('9007199254740993'),
      fact_class: 'MUTATION',
      catalogue_operation_id: 'op',
      intent_id: null,
      outcome_version: 1,
      principal_type: 'USER',
      principal_id: null,
      decision: 'ALLOWED',
      reason_category: 'granted',
      purpose: null,
      policy_version: null,
      target_ref: null,
      corrects_id: null,
      occurred_at: new Date('2026-11-12T08:00:00.000Z'),
      prev_hash: '0'.repeat(64),
    };
    const later = {
      ...base,
      occurred_at: new Date('2026-11-12T08:00:00.001Z'),
    };
    const nextSeq = { ...base, sequence: BigInt('9007199254740992') };
    mustHold(
      computeAuditFactHash(base, canon) !== computeAuditFactHash(later, canon),
      'instant precision bound',
    );
    mustHold(
      computeAuditFactHash(base, canon) !==
        computeAuditFactHash(nextSeq, canon),
      'bigint precision bound',
    );
    const d1 = canon(new Prisma.Decimal('12345678901234567.89'));
    const d2 = canon(new Prisma.Decimal('12345678901234567.88'));
    mustHold(d1 !== d2, 'decimal precision bound');
  },
};

const casCase: MutationProofCase<LeaseDeps> = {
  id: 'job-lease-fencing-cas',
  guarantee: 'COMPARE_AND_SET',
  real: DEFAULT_LEASE_DEPS,
  mutants: {
    'CAS without lease_token': {
      ...DEFAULT_LEASE_DEPS,
      casWhere: (id) => ({ id }),
    },
  },
  check: async (deps, fx) => {
    const store = createDurableProcessStore(fx);
    const t0 = new Date('2026-11-12T08:00:00Z');
    store.tables.job_queue.rows.push({
      id: 'job-1',
      queue: 'sms',
      name: 'send',
      payload: {},
      status: 'pending',
      attempts: 0,
      max_attempts: 3,
      run_after: t0,
      lease_token: null,
      lease_expires_at: null,
      effect_id: null,
      tenant_id: fx.tenantB.tenantId,
      organization_id: fx.tenantB.s3.organizationId,
    });
    const at = (ms: number) => ({
      ...deps,
      now: () => new Date(t0.getTime() + ms),
    });
    const stale = await claimExpiredGeneration(
      store.db as never,
      'sms',
      'w1',
      60_000,
      at(0),
    );
    const fresh = await claimExpiredGeneration(
      store.db as never,
      'sms',
      'w2',
      60_000,
      at(61_000),
    );
    mustHold(
      !!stale && !!fresh && stale.effectId === fresh.effectId,
      'same effect across generations',
    );
    let staleWon = true;
    try {
      await completeLease(
        store.db as never,
        stale!,
        'completed',
        null,
        at(62_000),
      );
    } catch {
      staleWon = false;
    }
    mustHold(!staleWon, 'stale completion loses CAS');
    mustHold(
      store.tables.job_queue.rows[0].status === 'processing' &&
        store.tables.job_queue.rows[0].claimed_by === 'w2',
      'current generation keeps the job',
    );
  },
};

const historyCase: MutationProofCase<AuditVerifierDeps> = {
  id: 'audit-correction-history-link',
  guarantee: 'HISTORY_LINK',
  real: DEFAULT_AUDIT_VERIFIER_DEPS,
  mutants: {
    'correction links unchecked': {
      ...DEFAULT_AUDIT_VERIFIER_DEPS,
      checkCorrectionLinks: false,
    },
  },
  check: async (deps, fx) => {
    const store = createDurableProcessStore(fx);
    const s = fx.tenantB.s2;
    const original = await append(
      store,
      input(s.tenantId, s.organizationId, 1),
    );
    await append(store, input(s.tenantId, s.organizationId, 2));
    await append(
      store,
      input(s.tenantId, s.organizationId, 1, {
        factClass: 'CORRECTION',
        correctsId: original.audit_event_id,
        outcomeVersion: 2,
      }),
    );
    // Re-point the correction at a fact of another target (history forged), re-hashing so only the link check can catch it.
    const rows = store.tables.audit_facts.rows as unknown as AuditFactRow[];
    const fix = rows[2];
    fix.corrects_id = rows[1].audit_event_id;
    fix.hash = computeAuditFactHash(fix);
    const r = await verifyTenantChain(
      store.db as never,
      s.tenantId,
      BigInt(1),
      BigInt(3),
      undefined,
      deps,
    );
    mustHold(
      !r.verified && r.first_divergence?.kind === 'BROKEN_CORRECTION_LINK',
      'correction keeps original and new values linked',
    );
  },
};

describe('feature 15 BP-BLUEPRINT-0074-001 FR-004 adverse persistence fixtures falsify each guarantee', () => {
  it('builds independent fixtures: fresh ids, two tenants, sibling schools under one group root', () => {
    const a = buildAdversePersistenceFixture();
    const b = buildAdversePersistenceFixture();
    expect(a.tenantA.tenantId).not.toBe(b.tenantA.tenantId);
    expect(a.tenantB.s2.tenantId).toBe(a.tenantB.s3.tenantId);
    expect(
      a.organizationRows.filter(
        (o) => o.parent_organization_id === a.tenantB.groupRootId,
      ),
    ).toHaveLength(2);
  });

  it.each([
    ['predicate', predicateCase],
    ['namespace constraint', namespaceCase],
    ['decimal/date conversion', conversionCase],
    ['compare-and-set', casCase],
    ['history link', historyCase],
  ] as Array<[string, MutationProofCase<unknown>]>)(
    '%s: real passes, every mutant fails, restoration passes',
    async (_n, c) => {
      const report = await proveByMutation(c);
      expect(report.passedBefore).toBe(true);
      expect(report.mutants.every((m) => m.killed)).toBe(true);
      expect(report.passedAfterRestore).toBe(true);
      expect(report.proven).toBe(true);
    },
  );
});
