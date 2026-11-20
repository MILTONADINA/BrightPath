import { ProviderCallbackService } from '../integrations/provider-callback.service';
import { ProductionSignalService } from '../audit/production-signal.service';
import { ProviderCallbackController } from '../integrations/provider-callback.controller';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import {
  PROVIDER_CALLBACK_CATALOGUE,
  providerContractGaps,
  resolveCallbackAdmission,
} from '../integrations/provider-callback-contract.helper';
import {
  canonicalSignedBytes,
  constantTimeEqual,
} from '../integrations/provider-callback-verifier.helper';
import { ErrorCode } from './errors/error-codes';
import { AbuseBudgetService } from './abuse-budget/abuse-budget.service';
import {
  ABUSE_BUDGET_CONFIG,
  budgetConfigStatus,
  isApprovedBudgetConfig,
  type AbuseBudgetConfig,
} from './abuse-budget/abuse-budget.config';
import { budgetCounterStore } from './abuse-budget/abuse-budget.spec-helper';
import {
  evaluateCompletionChain,
  evaluateCompletionIgnoringClaims,
  evaluateOperationEvidence,
  EVIDENCE_KINDS,
  MANDATORY_EVIDENCE_KINDS,
} from '../audit/api-provider-observability.helper';
import {
  admitSignalLabels,
  PRODUCTION_SIGNAL_CATALOGUE,
  REQUIRED_SIGNAL_CATEGORIES,
  signalCatalogueGaps,
} from '../audit/production-signal-catalogue.helper';
import {
  callbackHarness,
  callbackOutcome,
  contractFor,
  fixtureKey,
  PAYMENT_OP,
  RESEND_OP,
  signPayment,
} from '../integrations/provider-callback.spec-helper';
import {
  CURRENT,
  OP,
  passingTrace,
  STALE,
} from '../audit/api-provider-observability.spec-helper';

const NOW = 1_800_000_000_000;
const TS = NOW / 1000;
const PAY_BODY = '{"status":"settled","reference":"R-1"}';
const REJECT = ErrorCode.PROVIDER_CALLBACK_REJECTED;

const SMALL_CONFIG: AbuseBudgetConfig = {
  version: 'test.1',
  approved: false,
  calibration: null,
  degradedOriginCapPerWindow: 5,
  operations: {
    'test.op': {
      operationClass: 'public',
      amplifying: false,
      credentialBearing: false,
      windowSeconds: 60,
      limits: { principal: 5 },
    },
  },
};

describe('BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001 FR-001 FR-005 callback rows', () => {
  it('BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001 FR-001 each admitted callback operation has its own versioned identity and a complete contract, payment and communication kept apart', () => {
    const ops = PROVIDER_CALLBACK_CATALOGUE.map((c) => c.providerOperation);
    expect(new Set(ops).size).toBe(ops.length);
    expect(ops).toEqual(expect.arrayContaining([PAYMENT_OP, RESEND_OP]));
    expect(contractFor(PAYMENT_OP).callbackClass).toBe('payment');
    expect(contractFor(RESEND_OP).callbackClass).toBe('communication');
    expect(contractFor(PAYMENT_OP).scheme).not.toBe(
      contractFor(RESEND_OP).scheme,
    );
    for (const c of PROVIDER_CALLBACK_CATALOGUE) {
      expect(c.contractVersion).toBeGreaterThanOrEqual(1);
      expect(providerContractGaps(c)).toEqual([]);
    }
    // A contract missing replay/bounds/routing is reported, not silently admitted.
    const broken = {
      ...contractFor(PAYMENT_OP),
      replayWindowSeconds: 0,
      payloadMaxBytes: 0,
      routingKeys: [],
    } as never;
    expect(providerContractGaps(broken)).toEqual(
      expect.arrayContaining(['replay_window', 'payload_bounds', 'routing']),
    );
  });

  it('BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001 FR-002 verifies the raw bytes in constant time and denies wrong bytes, key, account, environment and replay with one non-revealing code', async () => {
    const { db, key, service } = callbackHarness(PAYMENT_OP);
    const ok = signPayment(key.secret, PAY_BODY, { ts: TS });
    const variants = {
      bytes: { ...ok, rawBody: Buffer.from(`${PAY_BODY}\n`) },
      key: signPayment(fixtureKey().secret, PAY_BODY, { ts: TS }),
      account: signPayment(key.secret, PAY_BODY, { ts: TS, account: 'x' }),
      env: signPayment(key.secret, PAY_BODY, {
        ts: TS,
        environment: 'sandbox',
      }),
      stale: signPayment(key.secret, PAY_BODY, { ts: TS - 4000 }),
      future: signPayment(key.secret, PAY_BODY, { ts: TS + 4000 }),
    };
    const codes = new Set<string>();
    for (const req of Object.values(variants)) {
      codes.add(
        await callbackOutcome(
          service.receive(PAYMENT_OP, req.rawBody, req.headers, NOW),
        ),
      );
    }
    expect([...codes]).toEqual([REJECT]);
    expect(db.receipts).toHaveLength(0);
    const buf = Buffer.from('ab');
    expect(constantTimeEqual(buf, Buffer.from('ab'))).toBe(true);
    expect(constantTimeEqual(buf, Buffer.from('ac'))).toBe(false);
    expect(constantTimeEqual(buf, Buffer.from('abc'))).toBe(false);
    expect(
      canonicalSignedBytes(
        contractFor(RESEND_OP),
        {
          'svix-id': 'm1',
          'svix-timestamp': '10',
        } as never,
        Buffer.from('B'),
      )?.toString(),
    ).toBe('m1.10.B');
    const accepted = await service.receive(
      PAYMENT_OP,
      ok.rawBody,
      ok.headers,
      NOW,
    );
    expect(accepted.status).toBe(200);
  });

  it('BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001 FR-002 a reused delivery nonce is denied with the one non-revealing code before any durable acceptance', async () => {
    const { db, key, service } = callbackHarness(PAYMENT_OP);
    const req = signPayment(key.secret, PAY_BODY, { ts: TS });
    const first = await service.receive(
      PAYMENT_OP,
      req.rawBody,
      req.headers,
      NOW,
    );
    expect(first.status).toBe(200);
    expect(db.receipts).toHaveLength(1);
    const again = await callbackOutcome(
      service.receive(PAYMENT_OP, req.rawBody, req.headers, NOW),
    );
    expect(again).toBe(REJECT);
    expect(db.receipts).toHaveLength(1);
    expect(db.receipts[0].duplicate_count).toBe(0);
    expect(db.receipts[0].delivery_nonces).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001 FR-003 an unauthenticated callback still needs provider authentication and public metadata grants nothing', async () => {
    const meta = Reflect.getMetadata(
      IS_PUBLIC_KEY,
      ProviderCallbackController.prototype.receive,
    );
    expect(meta).not.toBe(true);
    expect(
      Reflect.getMetadata(IS_PUBLIC_KEY, ProviderCallbackController),
    ).not.toBe(true);
    const { db, service } = callbackHarness(RESEND_OP);
    // No BrightPath session and no provider signature: denied.
    expect(
      await callbackOutcome(
        service.receive(RESEND_OP, Buffer.from('{}'), {}, NOW),
      ),
    ).toBe(REJECT);
    expect(db.receipts).toHaveLength(0);
    // Every catalogue contract is disabled by default regardless of any route metadata.
    for (const c of PROVIDER_CALLBACK_CATALOGUE) {
      expect(
        resolveCallbackAdmission({
          contract: c,
          contractRowEnabled: true,
          profileAdmits: true,
        }),
      ).toBe('disabled');
    }
    const shipped = new ProviderCallbackService(
      db.client(),
      new ProductionSignalService(),
      PROVIDER_CALLBACK_CATALOGUE,
      { resolveKeys: async () => [] },
      { admits: () => true },
    );
    expect(() => shipped.assertCodeAdmitted(RESEND_OP)).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    expect(
      await callbackOutcome(
        shipped.receive(RESEND_OP, Buffer.from('{}'), {}, NOW),
      ),
    ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
  });

  it('BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001 FR-004 acknowledges only after the durable receipt: a crash before commit yields no ack and the retry sees the same event', async () => {
    const { db, key, service } = callbackHarness(PAYMENT_OP);
    const req = signPayment(key.secret, PAY_BODY, { ts: TS });
    db.failNextTransaction = true;
    expect(
      await callbackOutcome(
        service.receive(PAYMENT_OP, req.rawBody, req.headers, NOW),
      ),
    ).toBe(ErrorCode.PROVIDER_CALLBACK_UNAVAILABLE);
    expect(db.receipts).toHaveLength(0);
    expect(db.audit).toHaveLength(0);
    const ack = await service.receive(
      PAYMENT_OP,
      req.rawBody,
      req.headers,
      NOW,
    );
    // The receipt and its audit fact were committed by the time the ack returned.
    expect(db.receipts).toHaveLength(1);
    expect(db.audit.map((a) => a.action)).toEqual([
      'provider.callback.received',
    ]);
    const retry = signPayment(key.secret, PAY_BODY, { ts: TS + 3 });
    const again = await service.receive(
      PAYMENT_OP,
      retry.rawBody,
      retry.headers,
      NOW + 3000,
    );
    expect(again).toEqual(ack);
    expect(db.receipts).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001 FR-005 a duplicate gets the retained result with no second effect and a conflicting callback goes to reconciliation unapplied', async () => {
    const { db, key, service } = callbackHarness(PAYMENT_OP);
    const first = signPayment(key.secret, PAY_BODY, { ts: TS });
    const ack1 = await service.receive(
      PAYMENT_OP,
      first.rawBody,
      first.headers,
      NOW,
    );
    const dup = signPayment(key.secret, PAY_BODY, { ts: TS + 2 });
    const ack2 = await service.receive(
      PAYMENT_OP,
      dup.rawBody,
      dup.headers,
      NOW + 2000,
    );
    expect(ack2).toEqual(ack1);
    expect(db.receipts).toHaveLength(1);
    expect(db.receipts[0].duplicate_count).toBe(1);
    expect(db.reconciliations).toHaveLength(0);
    const conflicting = signPayment(
      key.secret,
      '{"status":"reversed","reference":"R-1"}',
      { ts: TS + 4 },
    );
    const ack3 = await service.receive(
      PAYMENT_OP,
      conflicting.rawBody,
      conflicting.headers,
      NOW + 4000,
    );
    expect(ack3.body.result).toEqual({ status: 'settled', reference: 'R-1' });
    expect(db.receipts[0].state).toBe('RECEIVED');
    expect(db.reconciliations).toEqual([
      expect.objectContaining({ kind: 'CONFLICT' }),
    ]);
  });
});

describe('BP-BLUEPRINT-0413-001 FR-006 FR-008 abuse budget rows', () => {
  it('BP-BLUEPRINT-0413-001 FR-006 reservations are atomic and durable across instances and keys stay opaque per dimension', async () => {
    const store = budgetCounterStore();
    const a = new AbuseBudgetService(
      store.prisma as never,
      new ProductionSignalService(),
      SMALL_CONFIG,
    );
    const b = new AbuseBudgetService(
      store.prisma as never,
      new ProductionSignalService(),
      SMALL_CONFIG,
    );
    const req = { operation: 'test.op', origin: 'o', principalId: 'p-secret' };
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, i) => (i % 2 ? a : b).reserve(req, NOW)),
    );
    // Two "process" instances share one durable counter: exactly the limit passes.
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
    // A fresh instance (restart) still sees the spent budget.
    const restarted = new AbuseBudgetService(
      store.prisma as never,
      new ProductionSignalService(),
      SMALL_CONFIG,
    );
    expect((await restarted.reserve(req, NOW)).allowed).toBe(false);
    // Another principal has its own key; the stored key never carries the raw id.
    expect(
      (await restarted.reserve({ ...req, principalId: 'other' }, NOW)).allowed,
    ).toBe(true);
    for (const k of store.rows().keys())
      expect(k).not.toMatch(/p-secret|other/);
  });

  it('BP-BLUEPRINT-0413-001 FR-007 a victim-naming attacker cannot lock out the victim or the shared origin and amplification is bounded per target', async () => {
    const store = budgetCounterStore();
    const svc = new AbuseBudgetService(
      store.prisma as never,
      new ProductionSignalService(),
    );
    const cfg = ABUSE_BUDGET_CONFIG.operations;
    let attackerLoginAllowed = 0;
    for (let i = 0; i < 50; i += 1) {
      const v = await svc.reserve(
        {
          operation: 'auth.login',
          origin: 'attacker',
          targetIdentifier: 'victim@school.test',
        },
        NOW,
      );
      if (v.allowed) attackerLoginAllowed += 1;
    }
    expect(attackerLoginAllowed).toBe(cfg['auth.login'].limits.origin_target);
    // The victim from their own address, and the attacker naming someone else, still work.
    for (const origin of ['victim-home', 'attacker']) {
      const named =
        origin === 'attacker' ? 'other@school.test' : 'victim@school.test';
      expect(
        (
          await svc.reserve(
            { operation: 'auth.login', origin, targetIdentifier: named },
            NOW,
          )
        ).allowed,
      ).toBe(true);
    }
    // Amplification (mail) is bounded per target across many origins.
    let mails = 0;
    for (let i = 0; i < 40; i += 1) {
      const v = await svc.reserve(
        {
          operation: 'auth.recovery.request',
          origin: `o${i}`,
          targetIdentifier: 'victim@school.test',
        },
        NOW,
      );
      if (v.allowed && !v.suppressAmplification) mails += 1;
    }
    expect(mails).toBe(cfg['auth.recovery.request'].limits.target);
  });

  it('BP-BLUEPRINT-0413-001 FR-008 the provisional defaults are never reported as approved limits', () => {
    expect(ABUSE_BUDGET_CONFIG.approved).toBe(false);
    expect(ABUSE_BUDGET_CONFIG.calibration).toBeNull();
    expect(isApprovedBudgetConfig(ABUSE_BUDGET_CONFIG)).toBe(false);
    expect(budgetConfigStatus(ABUSE_BUDGET_CONFIG)).toBe('provisional');
    const calibration = {
      lb33Receipt: 'r33',
      lb34Receipt: 'r34',
      measuredAt: '2026-12-01',
    };
    // Flagging approved without measurement receipts or with a provisional version is refused.
    expect(
      isApprovedBudgetConfig({ ...ABUSE_BUDGET_CONFIG, approved: true }),
    ).toBe(false);
    expect(
      isApprovedBudgetConfig({
        ...ABUSE_BUDGET_CONFIG,
        approved: true,
        calibration,
      }),
    ).toBe(false);
    const measured = {
      ...ABUSE_BUDGET_CONFIG,
      approved: true,
      calibration,
      version: '2026-12-01.measured.1',
    };
    expect(isApprovedBudgetConfig(measured)).toBe(true);
    expect(
      isApprovedBudgetConfig({
        ...measured,
        calibration: { ...calibration, lb34Receipt: '' },
      }),
    ).toBe(false);
  });
});

describe('BP-BLUEPRINT-0414-001 FR-009 FR-011 verification and signal rows', () => {
  it('BP-BLUEPRINT-0414-001 FR-009 acceptance needs every mandatory and declared evidence kind bound to the exact current artifact', () => {
    expect(
      evaluateOperationEvidence(OP, passingTrace(), CURRENT).acceptance,
    ).toBe('accepted');
    for (const kind of MANDATORY_EVIDENCE_KINDS) {
      const v = evaluateOperationEvidence(
        OP,
        passingTrace().filter((l) => l.evidenceKind !== kind),
        CURRENT,
      );
      expect(v.acceptance).toBe('incomplete');
      expect(v.reasons).toContain(`evidence_missing:${kind}`);
    }
    // A declared proportional kind (smoke) becomes required once the requirement names it.
    const declared = passingTrace().map((l) =>
      l.linkKind === 'requirement'
        ? { ...l, declaredEvidenceKinds: ['smoke'] }
        : l,
    );
    expect(evaluateOperationEvidence(OP, declared, CURRENT).reasons).toContain(
      'evidence_missing:smoke',
    );
    expect(EVIDENCE_KINDS).toEqual(
      expect.arrayContaining(['smoke', 'idempotency']),
    );
    // Evidence bound to an older tree hash is stale against the current artifact.
    const stale = evaluateOperationEvidence(OP, passingTrace(STALE), CURRENT);
    expect(stale.acceptance).toBe('incomplete');
    expect(stale.reasons).toContain('evidence_stale:authorization_mutation');
  });

  it('BP-BLUEPRINT-0414-001 FR-010 removing the authorization mutation or the artifact binding keeps acceptance incomplete despite passing controller tests', () => {
    const claims = { controllerReturned200: true, ciGreen: true };
    const noMutation = passingTrace().filter(
      (l) => l.evidenceKind !== 'authorization_mutation',
    );
    const v1 = evaluateCompletionIgnoringClaims(
      OP,
      noMutation,
      CURRENT,
      claims,
    );
    expect(v1.acceptance).toBe('incomplete');
    expect(v1.reasons).toContain('evidence_missing:authorization_mutation');
    const v2 = evaluateCompletionIgnoringClaims(
      OP,
      passingTrace(),
      null,
      claims,
    );
    expect(v2.acceptance).toBe('incomplete');
    expect(v2.reasons).toContain('artifact_binding_missing');
    const unbound = passingTrace().map((l) => ({ ...l, artifactDigest: null }));
    expect(evaluateOperationEvidence(OP, unbound, CURRENT).acceptance).toBe(
      'incomplete',
    );
  });

  it('BP-BLUEPRINT-0414-001 FR-011 signals cover every category with owner and runbook and refuse personal data, IPs, tokens, payloads and exception text', () => {
    expect(signalCatalogueGaps()).toEqual([]);
    for (const category of REQUIRED_SIGNAL_CATEGORIES) {
      expect(
        PRODUCTION_SIGNAL_CATALOGUE.some((s) => s.category === category),
      ).toBe(true);
    }
    expect(
      signalCatalogueGaps(
        PRODUCTION_SIGNAL_CATALOGUE.map((s) => ({ ...s, owner: '' })),
      ),
    ).toEqual(
      expect.arrayContaining([`owner:${PRODUCTION_SIGNAL_CATALOGUE[0].name}`]),
    );
    const labelled = PRODUCTION_SIGNAL_CATALOGUE.find(
      (s) => Object.keys(s.labels).length > 0,
    )!;
    const [labelKey, allowed] = Object.entries(labelled.labels)[0];
    const good = Object.fromEntries(
      Object.entries(labelled.labels).map(([k, v]) => [k, v[0]]),
    );
    expect(admitSignalLabels(labelled.name, good)).toEqual(good);
    for (const bad of [
      'a@b.test',
      '10.0.0.1',
      'eyJhbGciOiJI',
      '+254 711 111 111',
      'Error: boom',
      '{"x":1}',
      `${allowed[0]}-unlisted`,
    ]) {
      expect(
        admitSignalLabels(labelled.name, { ...good, [labelKey]: bad }),
      ).toBeNull();
    }
    const svc = new ProductionSignalService();
    expect(svc.record(labelled.name, { ...good, [labelKey]: 'a@b.test' })).toBe(
      false,
    );
    expect(svc.snapshot().refused_total).toBe(1);
  });
});

describe('BP-BLUEPRINT-0415-001 FR-012 FR-013 completion chain rows', () => {
  it('BP-BLUEPRINT-0415-001 FR-012 completion needs the whole chain and deleting only the signal or only the recovery link makes it incomplete', () => {
    const full = evaluateCompletionChain(OP, passingTrace(), CURRENT);
    expect(full.completion).toBe('complete');
    expect(Object.values(full.links).every((s) => s === 'present')).toBe(true);
    for (const kind of ['signal', 'recovery'] as const) {
      const v = evaluateCompletionChain(
        OP,
        passingTrace().filter((l) => l.linkKind !== kind),
        CURRENT,
      );
      expect(v.completion).toBe('incomplete');
      expect(v.links[kind]).toBe('missing');
      expect(v.reasons).toEqual([`chain_missing:${kind}`]);
    }
    const stale = evaluateCompletionChain(OP, passingTrace(STALE), CURRENT);
    expect(stale.completion).toBe('incomplete');
    expect(stale.links.requirement).toBe('stale');
  });

  it('BP-BLUEPRINT-0415-001 FR-013 completion is a deterministic function of retained links and ignores a 200, green CI or a done task', () => {
    const noSignal = passingTrace().filter((l) => l.linkKind !== 'signal');
    const claimed = evaluateCompletionIgnoringClaims(OP, noSignal, CURRENT, {
      controllerReturned200: true,
      ciGreen: true,
      taskMarkedDone: true,
    });
    expect(claimed).toEqual(evaluateCompletionChain(OP, noSignal, CURRENT));
    expect(claimed.completion).toBe('incomplete');
    // Same links in any order give the same verdict.
    const shuffled = [...passingTrace()].reverse();
    expect(evaluateCompletionChain(OP, shuffled, CURRENT)).toEqual(
      evaluateCompletionChain(OP, passingTrace(), CURRENT),
    );
    // Links of a different operation never complete this one.
    const other = passingTrace().map((l) => ({
      ...l,
      operationId: 'other.op',
    }));
    expect(evaluateCompletionChain(OP, other, CURRENT).completion).toBe(
      'incomplete',
    );
  });
});
