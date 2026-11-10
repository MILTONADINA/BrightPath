import {
  API_PROVIDER_OBSERVABILITY_ACTIVATES,
  ABUSE_BUDGET_CONFIG,
  budgetVerdict,
  evaluateCompletionChain,
  evaluateOperationEvidence,
  isApprovedBudgetConfig,
  planBudgetChecks,
  PROVIDER_CALLBACK_CATALOGUE,
  providerContractGaps,
  resolveCallbackAdmission,
  verifyProviderCallback,
} from './graph-api-provider-observability-policy-helper';
import {
  candidate,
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
} from '../audit/api-provider-observability.spec-helper';

const NOW = 1_800_000_000_000;

describe('BPB-API-PROVIDER-OBSERVABILITY policy input', () => {
  it('BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001 declares a provider callback contract with canonical bytes, key rotation, replay window, routing and acknowledgement', () => {
    const ops = PROVIDER_CALLBACK_CATALOGUE.map((c) => c.providerOperation);
    expect(ops).toEqual([RESEND_OP, PAYMENT_OP]);
    for (const contract of PROVIDER_CALLBACK_CATALOGUE) {
      expect(providerContractGaps(contract)).toEqual([]);
      expect(contract.maxActiveKeys).toBeGreaterThanOrEqual(2);
      expect(contract.routingKeys).toEqual([
        'provider_account_ref',
        'environment',
      ]);
      expect(
        resolveCallbackAdmission({
          contract,
          contractRowEnabled: true,
          profileAdmits: true,
          routeMarkedPublic: true,
        }),
      ).toBe('disabled');
    }
    const route = candidate();
    const forged = signPayment(fixtureKey().secret, '{}', { ts: NOW / 1000 });
    expect(
      verifyProviderCallback({
        contract: contractFor(PAYMENT_OP),
        rawBody: forged.rawBody,
        headers: forged.headers,
        candidates: [route],
        nowMs: NOW,
      }).ok,
    ).toBe(false);
    expect(API_PROVIDER_OBSERVABILITY_ACTIVATES).toBe(false);
  });

  it('BP-BLUEPRINT-0413-AC-001 composes budget keys from origin, principal, tenant, operation and opaque identifier without a victim lock', () => {
    const anon = planBudgetChecks(
      ABUSE_BUDGET_CONFIG,
      {
        operation: 'auth.recovery.request',
        origin: 'nat',
        targetIdentifier: 'victim@x.test',
      },
      NOW,
    );
    const authed = planBudgetChecks(
      ABUSE_BUDGET_CONFIG,
      {
        operation: 'integrations.provider-test',
        origin: 'nat',
        principalId: 'u',
        tenantId: 't',
        targetIdentifier: 'v',
      },
      NOW,
    );
    expect([...anon, ...authed].map((c) => c.dimension)).toEqual([
      'origin',
      'origin_target',
      'target',
      'principal',
      'tenant',
      'target',
    ]);
    expect(
      [...anon, ...authed].every((c) => /^[0-9a-f]{64}$/.test(c.keyHash)),
    ).toBe(true);
    const targetOnly = [...anon, ...authed].filter((c) =>
      c.dimension.includes('target'),
    );
    expect(targetOnly.every((c) => c.effect === 'suppress')).toBe(true);
    expect(
      budgetVerdict(ABUSE_BUDGET_CONFIG, anon, [true, false, false]).allowed,
    ).toBe(true);
    expect(isApprovedBudgetConfig(ABUSE_BUDGET_CONFIG)).toBe(false);
  });

  it('BP-BLUEPRINT-0414-AC-001 marks an operation incomplete when an authorization mutation or the current artifact binding is absent', () => {
    expect(
      evaluateOperationEvidence(OP, passingTrace(), CURRENT).acceptance,
    ).toBe('accepted');
    const noMutation = passingTrace().filter(
      (l) => l.evidenceKind !== 'authorization_mutation',
    );
    expect(evaluateOperationEvidence(OP, noMutation, CURRENT).acceptance).toBe(
      'incomplete',
    );
    expect(evaluateOperationEvidence(OP, passingTrace(), null).acceptance).toBe(
      'incomplete',
    );
  });

  it('BP-BLUEPRINT-0415-AC-001 evaluates the chain of requirement, acceptance, decision, implementation, evidence, signal and recovery', () => {
    const verdict = evaluateCompletionChain(OP, passingTrace(), CURRENT);
    expect(Object.keys(verdict.links)).toEqual([
      'requirement',
      'acceptance',
      'decision',
      'implementation',
      'evidence',
      'signal',
      'recovery',
    ]);
    expect(verdict.completion).toBe('complete');
    for (const kind of ['signal', 'recovery'] as const) {
      expect(
        evaluateCompletionChain(
          OP,
          passingTrace().filter((l) => l.linkKind !== kind),
          CURRENT,
        ).completion,
      ).toBe('incomplete');
    }
  });
});
