// PENDING-MIGRATION-COVERAGE: provider_operation_contracts @ 20261110124415_55_api_provider_observability.sql
// PENDING-MIGRATION-COVERAGE: provider_callback_accounts @ 20261110124415_55_api_provider_observability.sql
// PENDING-MIGRATION-COVERAGE: provider_callback_receipts @ 20261110124415_55_api_provider_observability.sql
// PENDING-MIGRATION-COVERAGE: provider_callback_reconciliations @ 20261110124415_55_api_provider_observability.sql
// PENDING-MIGRATION-COVERAGE: abuse_budget_counters @ 20261110124415_55_api_provider_observability.sql
// PENDING-MIGRATION-COVERAGE: operation_evidence_links @ 20261110124415_55_api_provider_observability.sql
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import { ProductionSignalService } from '../audit/production-signal.service';
import { ProviderCallbackService } from '../integrations/provider-callback.service';
import { AbuseBudgetService } from './abuse-budget/abuse-budget.service';
import { ABUSE_BUDGET_CONFIG } from './abuse-budget/abuse-budget.config';
import {
  evaluateCompletionChain,
  evaluateCompletionIgnoringClaims,
  evaluateOperationEvidence,
} from '../audit/api-provider-observability.helper';
import { valueLooksSensitive } from '../audit/production-signal-catalogue.helper';
import {
  CallbackTablesDouble,
  contractFor,
  enabledCatalogue,
  fixtureKey,
  PAYMENT_OP,
  RESEND_OP,
  SCHOOL_A,
  signPayment,
  signResend,
  TENANT_A,
  type SignedRequest,
} from '../integrations/provider-callback.spec-helper';
import {
  CURRENT,
  OP,
  passingTrace,
} from '../audit/api-provider-observability.spec-helper';

const NOW = 1_800_000_000_000;
const TS = NOW / 1000;

function harness(op: string) {
  const db = new CallbackTablesDouble();
  const key = fixtureKey();
  db.contracts.push({
    provider_operation: op,
    contract_version: contractFor(op).contractVersion,
    enabled: true,
  });
  db.accounts.push({
    id: 'a1',
    tenant_id: TENANT_A,
    organization_id: SCHOOL_A,
    provider_operation: op,
    provider_account_ref: 'acct_a',
    environment: 'production',
    key_refs: ['k1'],
    enabled: true,
  });
  const signals = new ProductionSignalService();
  const svc = new ProviderCallbackService(
    db.client(),
    signals,
    enabledCatalogue(),
    { resolveKeys: async () => [key] },
    { admits: () => true },
  );
  return { db, key, svc, signals };
}

async function outcome(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'ok';
  } catch (e) {
    return (e as DomainException).code;
  }
}

function counterPrisma() {
  const counters = new Map<string, number>();
  return {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const snap = new Map(counters);
      try {
        return await fn({
          $queryRaw: async (sql: { values: unknown[] }) => {
            const [k, s, c, , , limit] = sql.values as [
              string,
              Date,
              number,
              Date,
              unknown,
              number,
            ];
            const id = `${k}|${s.getTime()}`;
            const next = (counters.get(id) ?? 0) + c;
            if (counters.has(id) && next > limit) return [];
            counters.set(id, next);
            return [{ count: next }];
          },
        });
      } catch (e) {
        counters.clear();
        for (const [k, v] of snap) counters.set(k, v);
        throw e;
      }
    },
  };
}

describe('BPB-API-PROVIDER-OBSERVABILITY acceptance', () => {
  it('BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001 payment and non-payment fixtures deny every wrong-signature variant before durable acceptance and apply a duplicate once', async () => {
    for (const op of [PAYMENT_OP, RESEND_OP]) {
      const { db, key, svc } = harness(op);
      const body =
        op === PAYMENT_OP
          ? '{"status":"settled","reference":"R-9"}'
          : '{"type":"email.bounced","created_at":"2026-11-10"}';
      const sign = (
        secret: Buffer,
        b: string,
        o: Record<string, unknown> = {},
      ): SignedRequest =>
        op === PAYMENT_OP
          ? signPayment(secret, b, { ts: TS, ...o })
          : signResend(secret, b, {
              ts: TS,
              ...(o as { id?: string; ts?: number }),
            });
      const genuine = sign(key.secret, body);
      const wrong: SignedRequest[] = [
        { ...genuine, rawBody: Buffer.from(`${body} `) }, // wrong signed bytes
        sign(fixtureKey().secret, body), // wrong key
        sign(key.secret, body, { ts: TS - 3600 }), // invalid replay window
      ];
      if (op === PAYMENT_OP) {
        wrong.push(sign(key.secret, body, { account: 'acct_x' })); // wrong account
        wrong.push(sign(key.secret, body, { environment: 'sandbox' })); // wrong environment
      }
      for (const req of wrong) {
        expect(
          await outcome(svc.receive(op, req.rawBody, req.headers, NOW)),
        ).toBe(ErrorCode.PROVIDER_CALLBACK_REJECTED);
      }
      expect(db.receipts).toHaveLength(0);
      expect(
        await outcome(
          svc.receive(
            'fixture.other.route',
            genuine.rawBody,
            genuine.headers,
            NOW,
          ),
        ),
      ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);

      db.failNextTransaction = true; // crash before the durable receipt
      expect(
        await outcome(svc.receive(op, genuine.rawBody, genuine.headers, NOW)),
      ).toBe(ErrorCode.PROVIDER_CALLBACK_UNAVAILABLE);
      expect(db.receipts).toHaveLength(0);

      const first = await svc.receive(
        op,
        genuine.rawBody,
        genuine.headers,
        NOW,
      );
      const retry = sign(key.secret, body, { ts: TS + 10 });
      const dup = await svc.receive(
        op,
        retry.rawBody,
        retry.headers,
        NOW + 10_000,
      );
      expect(dup).toEqual(first);
      expect(db.receipts).toHaveLength(1);
      expect(
        await outcome(
          svc.receive(op, genuine.rawBody, genuine.headers, NOW + 20_000),
        ),
      ).toBe(ErrorCode.PROVIDER_CALLBACK_REJECTED);
    }
  });

  it('BP-BLUEPRINT-0413-AC-001 200 users behind one address and a victim-naming attacker keep legitimate success and bound amplification', async () => {
    const svc = new AbuseBudgetService(
      counterPrisma() as never,
      new ProductionSignalService(),
    );
    let ok = 0;
    for (let u = 0; u < 200; u += 1) {
      if (
        (
          await svc.reserve(
            { operation: 'auth.login', origin: 'nat', principalId: `u${u}` },
            NOW,
          )
        ).allowed
      )
        ok += 1;
    }
    let mails = 0;
    for (let i = 0; i < 10_000; i += 1) {
      const v = await svc.reserve(
        {
          operation: 'auth.recovery.request',
          origin: 'attacker',
          targetIdentifier: 'victim@school.test',
        },
        NOW,
      );
      if (v.allowed && !v.suppressAmplification) mails += 1;
    }
    expect(ok / 200).toBeGreaterThanOrEqual(0.99);
    expect(mails).toBeLessThanOrEqual(
      ABUSE_BUDGET_CONFIG.operations['auth.recovery.request'].limits.target!,
    );
    expect(
      (
        await svc.reserve(
          { operation: 'auth.login', origin: 'nat', principalId: 'victim' },
          NOW,
        )
      ).allowed,
    ).toBe(true);
    expect(
      (
        await svc.reserve(
          {
            operation: 'auth.recovery.request',
            origin: 'nat',
            targetIdentifier: 'teacher@school.test',
          },
          NOW,
        )
      ).suppressAmplification,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0414-AC-001 removing an authorization mutation or the artifact binding leaves acceptance incomplete even when controller tests pass', () => {
    const claims = { controllerReturned200: true, ciGreen: true };
    const noMutation = passingTrace().filter(
      (l) => l.evidenceKind !== 'authorization_mutation',
    );
    expect(
      evaluateCompletionIgnoringClaims(OP, noMutation, CURRENT, claims)
        .acceptance,
    ).toBe('incomplete');
    const unbound = passingTrace().map((l) => ({ ...l, artifactDigest: null }));
    expect(evaluateOperationEvidence(OP, unbound, CURRENT).acceptance).toBe(
      'incomplete',
    );
    expect(
      evaluateCompletionIgnoringClaims(OP, passingTrace(), null, claims)
        .acceptance,
    ).toBe('incomplete');
  });

  it('BP-BLUEPRINT-0415-AC-001 deleting only the production signal or only the recovery link refuses completion and no signal carries personal data', async () => {
    expect(
      evaluateCompletionChain(OP, passingTrace(), CURRENT).completion,
    ).toBe('complete');
    for (const kind of ['signal', 'recovery'] as const) {
      expect(
        evaluateCompletionChain(
          OP,
          passingTrace().filter((l) => l.linkKind !== kind),
          CURRENT,
        ).completion,
      ).toBe('incomplete');
    }
    const { key, svc, signals } = harness(PAYMENT_OP);
    const canaryBody =
      '{"status":"settled","reference":"R-1","payer":"canary@leak.test","phone":"+254711111111"}';
    const ok = signPayment(key.secret, canaryBody, { ts: TS });
    await svc.receive(PAYMENT_OP, ok.rawBody, ok.headers, NOW);
    const bad = signPayment(fixtureKey().secret, canaryBody, { ts: TS });
    await outcome(svc.receive(PAYMENT_OP, bad.rawBody, bad.headers, NOW));
    const snapshot = signals.snapshot();
    for (const series of snapshot.signals) {
      for (const value of Object.values(series.labels))
        expect(valueLooksSensitive(value)).toBe(false);
    }
    expect(JSON.stringify(snapshot)).not.toMatch(
      /canary|254711111111|acct_a|R-1/,
    );
  });
});
