/**
 * Feature 73 (BPB-PROVIDER-CUSTODY) row proofs FR-016..FR-021 (BP-INT-PROVIDER-001).
 *
 * Drives the REAL ProviderDecisionsService, the legacy-integrations provider
 * gate (admit*ConnectionTest, custodyOnSave), the capability projection and
 * the D2 policy. Only Prisma is an in-memory double.
 */
import { ErrorCode } from './errors/error-codes';
import {
  ENABLED_MATRIX_EVIDENCE,
  RELEASE_AUTHORITY_ENFORCED,
  advertisedOperations,
} from './graph-provider-custody-policy-helper';
import { ProviderDecisionsService } from '../integrations/provider-decisions.service';
import { toPolicyDecision } from '../integrations/provider-decisions.helper';
import {
  admitPaymentConnectionTest,
  admitSmsConnectionTest,
  custodyOnSave,
  productionSafeStatus,
  SMS_CONNECTION_TEST_PURPOSE,
} from '../integrations/integrations-provider-gate.helper';
import {
  enableDenial,
  projectProvider,
} from '../integrations/integrations-capability-status.helper';
import { SMS_DISPATCH_OPERATION } from '../communication/sms/sms-provider-decision-gate.helper';

const NOW = new Date('2026-11-20T12:00:00Z');
const FAR = '2099-01-01T00:00:00Z';
const PAST = '2026-01-01T00:00:00Z';
const COLLECT = 'finance.collection.mobile_money';
const REFUND = 'finance.refund.mobile_money';

const ev = (
  kind: string,
  environment: 'sandbox' | 'live' = 'sandbox',
  valid_to: string | null = FAR,
) => ({ kind, digest: `sha256:${kind}`, environment, valid_to });

function row(over: Record<string, unknown> = {}) {
  return {
    id: 'dec-mpesa',
    tenant_id: 't1',
    catalogue_operation_id: COLLECT,
    provider: 'mpesa',
    product_version: 'daraja-v1',
    country: 'KE',
    currency: 'KES',
    account_ref: '174379',
    signing_key_ref: null,
    environment: 'sandbox',
    status: 'SANDBOX_VERIFIED',
    evidence_digest: 'sha256:x',
    evidence: [ev('account_contract'), ev('callback_contract')],
    required_evidence: ['account_contract', 'callback_contract'],
    admitted_purposes: [] as string[],
    valid_from: new Date(PAST),
    valid_to: null,
    created_at: NOW,
    invalidated_at: null as Date | null,
    ...over,
  };
}
const smsRow = (over: Record<string, unknown> = {}) =>
  row({
    id: 'dec-sms',
    catalogue_operation_id: SMS_DISPATCH_OPERATION,
    provider: 'africastalking',
    product_version: 'messaging-version1',
    currency: null,
    account_ref: 'sandbox',
    evidence: [ev('pricing'), ev('purpose_approval')],
    required_evidence: ['pricing', 'purpose_approval'],
    admitted_purposes: [SMS_CONNECTION_TEST_PURPOSE],
    ...over,
  });
const emailRow = () =>
  row({
    id: 'dec-email',
    catalogue_operation_id: 'communication.email.dispatch',
    provider: 'email_gateway',
    currency: null,
    evidence: [ev('account_contract')],
    required_evidence: ['account_contract'],
  });

function harness(rows: Array<Record<string, any>>) {
  const prisma: any = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
    },
    integration_provider_decisions: {
      findMany: jest.fn(async ({ where }) => {
        const parts: any[] = Array.isArray(where?.AND) ? where.AND : [where];
        const f: Record<string, unknown> = {};
        for (const p of parts) {
          for (const k of ['provider', 'catalogue_operation_id', 'tenant_id']) {
            if (typeof p?.[k] === 'string') f[k] = p[k];
          }
        }
        return rows.filter(
          (r) =>
            (r.tenant_id === 't1' || r.tenant_id === null) &&
            Object.entries(f).every(([k, v]) => r[k] === v),
        );
      }),
      updateMany: jest.fn(async ({ where, data }) => {
        const ids: string[] = where.id?.in ?? [];
        const hit = rows.filter(
          (r) =>
            r.tenant_id === where.tenant_id &&
            (ids.length === 0 || ids.includes(r.id)) &&
            (!where.provider || r.provider === where.provider) &&
            !['INVALIDATED', 'SUPERSEDED'].includes(r.status),
        );
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      }),
    },
  };
  const decisions = new ProviderDecisionsService(prisma);
  return { prisma, decisions, deps: { prisma, decisions } };
}

const mpesaCreds = (over: Record<string, unknown> = {}) => ({
  business_shortcode: '174379',
  currency: 'KES',
  is_sandbox: true,
  passkey: 'pk-1',
  ...over,
});
const smsCreds = { username: 'sandbox', apiKey: 'at-key' };
const reason = (e: any) => e?.details?.reason;

async function refusal(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e: any) {
    expect(e.code).toBe(ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED);
    return reason(e);
  }
  throw new Error('expected the operation to be refused');
}

describe('BP-INT-PROVIDER-001 sandbox / expired / mismatched provider contracts', () => {
  it('BP-INT-PROVIDER-001 FR-016 a sandbox merchant, wrong product version, mismatched currency or expired callback contract prevents that provider while a separately valid provider stays available', async () => {
    const valid = () => [row(), smsRow()];
    const h0 = harness(valid());
    await expect(
      admitPaymentConnectionTest(h0.deps, 't1', 'mpesa', 'mpesa', mpesaCreds()),
    ).resolves.toMatchObject({
      decision_id: 'dec-mpesa',
      environment: 'sandbox',
    });

    const cases: Array<
      [string, Record<string, unknown>, Record<string, unknown>, string]
    > = [
      // sandbox merchant presented as live: sandbox decision never admits live
      ['sandbox merchant', {}, { is_sandbox: false }, 'environment_mismatch'],
      [
        'wrong product version',
        { product_version: 'daraja-v2' },
        {},
        'product_version_mismatch',
      ],
      ['mismatched currency', {}, { currency: 'USD' }, 'currency_mismatch'],
      [
        'expired callback contract',
        {
          evidence: [
            ev('account_contract'),
            ev('callback_contract', 'sandbox', PAST),
          ],
        },
        {},
        'evidence_expired',
      ],
    ];
    for (const [, decisionOver, credOver, expected] of cases) {
      const h = harness([row(decisionOver), smsRow()]);
      expect(
        await refusal(
          admitPaymentConnectionTest(
            h.deps,
            't1',
            'mpesa',
            'mpesa',
            mpesaCreds(credOver),
          ),
        ),
      ).toBe(expected);
      // the separately valid provider is unaffected by the denied one
      await expect(
        admitSmsConnectionTest(h.deps, 't1', 'africastalking', smsCreds),
      ).resolves.toMatchObject({ decision_id: 'dec-sms' });
    }
  });

  it('BP-INT-PROVIDER-001 FR-017 an SMS account with expired pricing or an unsupported purpose does not dispatch, email stays usable and only the official path is used', async () => {
    const expired = harness([
      smsRow({
        evidence: [ev('pricing', 'sandbox', PAST), ev('purpose_approval')],
      }),
      emailRow(),
    ]);
    expect(
      await refusal(
        admitSmsConnectionTest(expired.deps, 't1', 'africastalking', smsCreds),
      ),
    ).toBe('evidence_expired');
    await expect(
      expired.decisions.evaluate(
        't1',
        {
          catalogue_operation_id: 'communication.email.dispatch',
          provider: 'email_gateway',
          product_version: 'daraja-v1',
          country: 'KE',
          currency: null,
          account_ref: '174379',
          signing_key_ref: null,
          environment: 'sandbox',
        },
        NOW,
      ),
    ).resolves.toMatchObject({ kind: 'allow', decision_id: 'dec-email' });

    const unsupported = harness([
      smsRow({ admitted_purposes: ['route.send'] }),
      emailRow(),
    ]);
    expect(
      await refusal(
        admitSmsConnectionTest(
          unsupported.deps,
          't1',
          'africastalking',
          smsCreds,
        ),
      ),
    ).toBe('purpose_not_admitted');

    // official integration path only: an unofficial SMS provider is refused
    const ok = harness([smsRow()]);
    expect(
      await refusal(
        admitSmsConnectionTest(ok.deps, 't1', 'unofficial_gateway', smsCreds),
      ),
    ).toBe('official_path_absent');
    await expect(
      admitSmsConnectionTest(ok.deps, 't1', 'africastalking', smsCreds),
    ).resolves.toMatchObject({ decision_id: 'dec-sms' });
  });

  it('BP-INT-PROVIDER-001 FR-018 M-Pesa sandbox success does not enable MTN MoMo, another currency, a wrong account or a refund without refund authority', async () => {
    const refundRow = row({
      id: 'dec-refund',
      catalogue_operation_id: REFUND,
      required_evidence: [
        'account_contract',
        'callback_contract',
        'refund_authority',
      ],
      evidence: [ev('account_contract'), ev('callback_contract')],
    });
    const h = harness([row(), refundRow]);
    await expect(
      admitPaymentConnectionTest(h.deps, 't1', 'mpesa', 'mpesa', mpesaCreds()),
    ).resolves.toMatchObject({ decision_id: 'dec-mpesa' });
    // another brand: MTN MoMo has no admitted account binding / decision
    expect(
      await refusal(
        admitPaymentConnectionTest(h.deps, 't1', 'mtn_momo', 'mtn', {
          api_key: 'k',
          currency: 'KES',
        }),
      ),
    ).toBe('account_binding_undefined');
    // another currency and a wrong merchant/account
    expect(
      await refusal(
        admitPaymentConnectionTest(
          h.deps,
          't1',
          'mpesa',
          'mpesa',
          mpesaCreds({ currency: 'UGX' }),
        ),
      ),
    ).toBe('currency_mismatch');
    expect(
      await refusal(
        admitPaymentConnectionTest(
          h.deps,
          't1',
          'mpesa',
          'mpesa',
          mpesaCreds({ business_shortcode: '999999' }),
        ),
      ),
    ).toBe('account_mismatch');
    // dependent operations: collection admitted, refund denied (authority incomplete)
    const outcome = await custodyOnSave(
      h.deps,
      't1',
      'mpesa',
      'mpesa',
      null,
      mpesaCreds(),
      NOW,
    );
    const byOp = Object.fromEntries(
      outcome.report.operations.map((o) => [o.catalogue_operation_id, o]),
    );
    expect(byOp[COLLECT]).toMatchObject({ admitted: true, reason: null });
    expect(byOp[REFUND]).toMatchObject({
      admitted: false,
      reason: 'evidence_missing',
    });
  });

  it('BP-INT-PROVIDER-001 FR-019 a provider named in settings without a current account contract and evidence stays a candidate with no advertised operation', async () => {
    expect(projectProvider([], NOW)).toMatchObject({
      candidate: true,
      custody_status: 'CANDIDATE',
      advertised_operations: [],
      capabilities: [],
    });
    const uncontracted = row({
      evidence: [ev('sandbox_test')],
      required_evidence: ['callback_contract'],
    });
    const h = harness([uncontracted]);
    const policy = [toPolicyDecision(uncontracted as any)];
    expect(projectProvider(policy, NOW)).toMatchObject({
      candidate: true,
      advertised_operations: [],
    });
    expect(enableDenial(policy, 'payment', undefined, NOW)).toBe(
      'candidate_only',
    );
    expect(await h.decisions.advertised('t1', 'mpesa', NOW)).toEqual([]);
    expect(await h.decisions.status('t1', 'mpesa', NOW)).not.toBe('ENABLED');
    // and the operation itself is refused, not merely hidden
    expect(
      await refusal(
        admitPaymentConnectionTest(
          h.deps,
          't1',
          'mpesa',
          'mpesa',
          mpesaCreds(),
        ),
      ),
    ).toBe('evidence_missing');
    // a provider with no decision at all advertises nothing either
    const none = harness([]);
    expect(await none.decisions.advertised('t1', 'mpesa', NOW)).toEqual([]);
    expect(
      await refusal(
        admitPaymentConnectionTest(
          none.deps,
          't1',
          'mpesa',
          'mpesa',
          mpesaCreds(),
        ),
      ),
    ).toBe('no_decision');
  });

  it('BP-INT-PROVIDER-001 FR-020 a change of account, currency, signing key or API version invalidates that operation decision and its dependent evidence until revalidated', async () => {
    const catalogue = row({
      id: 'dec-catalogue',
      tenant_id: null,
      account_ref: '777777',
    });
    const other = smsRow();
    const rows = [row(), catalogue, other];
    const h = harness(rows);
    const stored = mpesaCreds();
    // account change
    const byAccount = await custodyOnSave(
      h.deps,
      't1',
      'mpesa',
      'mpesa',
      stored,
      mpesaCreds({ business_shortcode: '555555' }),
      NOW,
    );
    expect(byAccount.report).toMatchObject({
      revalidation_required: true,
      binding_changed: ['account'],
      decisions_invalidated: 1,
    });
    expect(rows[0]).toMatchObject({ status: 'INVALIDATED' });
    expect(rows[0].invalidated_reason).toContain('account');
    // control-plane catalogue row and unrelated provider are not touched by this tenant path
    expect(catalogue.status).toBe('SANDBOX_VERIFIED');
    expect(other.status).toBe('SANDBOX_VERIFIED');
    // the old decision's evidence no longer admits anything: revalidation required
    const verdict = await h.decisions.evaluate(
      't1',
      {
        catalogue_operation_id: COLLECT,
        provider: 'mpesa',
        product_version: 'daraja-v1',
        country: 'KE',
        currency: 'KES',
        account_ref: '174379',
        signing_key_ref: null,
        environment: 'sandbox',
      },
      NOW,
    );
    expect(verdict).toMatchObject({
      kind: 'deny',
      reason: 'decision_invalidated',
    });
    // the new binding has no decision: dependent operations denied, not inherited
    expect(byAccount.report.operations.every((o) => !o.admitted)).toBe(true);
    expect(byAccount.enable_admitted).toBe(false);

    // currency change
    const hc = harness([row()]);
    const byCurrency = await custodyOnSave(
      hc.deps,
      't1',
      'mpesa',
      'mpesa',
      stored,
      mpesaCreds({ currency: 'UGX' }),
      NOW,
    );
    expect(byCurrency.report.binding_changed).toEqual(['currency']);
    expect(byCurrency.report.decisions_invalidated).toBe(1);
    // signing key (passkey) change
    const hk = harness([row()]);
    const byKey = await custodyOnSave(
      hk.deps,
      't1',
      'mpesa',
      'mpesa',
      stored,
      mpesaCreds({ passkey: 'pk-2' }),
      NOW,
    );
    expect(byKey.report.binding_changed).toEqual(['signing_key']);
    expect(byKey.report.decisions_invalidated).toBe(1);
    // API version change
    const hv = harness([row()]);
    await expect(
      hv.decisions.invalidateOnChange(
        't1',
        { provider: 'mpesa', product_version: 'daraja-v2' },
        'api_version',
        NOW,
      ),
    ).resolves.toBe(1);
    // an unchanged binding invalidates nothing
    const hs = harness([row()]);
    const same = await custodyOnSave(
      hs.deps,
      't1',
      'mpesa',
      'mpesa',
      stored,
      mpesaCreds(),
      NOW,
    );
    expect(same.report).toMatchObject({
      revalidation_required: false,
      decisions_invalidated: 0,
    });
    // revalidation: a fresh exact decision for the new binding is admitted again
    const hr = harness([row({ id: 'dec-new', account_ref: '555555' })]);
    await expect(
      admitPaymentConnectionTest(
        hr.deps,
        't1',
        'mpesa',
        'mpesa',
        mpesaCreds({ business_shortcode: '555555' }),
      ),
    ).resolves.toMatchObject({ decision_id: 'dec-new' });
  });

  it('BP-INT-PROVIDER-001 FR-021 a sandbox PASS, installed SDK or secret placeholder never yields production ENABLED status or effect while ADR-007 enforcement is absent', async () => {
    expect(RELEASE_AUTHORITY_ENFORCED).toBe(false);
    expect(productionSafeStatus('ENABLED')).toBe('LIVE_PENDING_RELEASE');
    // sandbox PASS: connection test is admitted as SANDBOX, never ENABLED
    const hs = harness([row()]);
    const pass = await admitPaymentConnectionTest(
      hs.deps,
      't1',
      'mpesa',
      'mpesa',
      mpesaCreds(),
    );
    expect(pass.provider_status).toBe('SANDBOX');
    const saved = await custodyOnSave(
      hs.deps,
      't1',
      'mpesa',
      'mpesa',
      null,
      mpesaCreds(),
      NOW,
    );
    expect(saved.report.provider_status).toBe('SANDBOX');
    // a fully evidenced live approval still cannot reach ENABLED or run a live effect
    const liveEvidence = ENABLED_MATRIX_EVIDENCE.map((k) => ev(k, 'live'));
    const live = row({
      environment: 'live',
      status: 'LIVE_APPROVED',
      evidence: liveEvidence,
      required_evidence: [...ENABLED_MATRIX_EVIDENCE],
    });
    const hl = harness([live]);
    expect(await hl.decisions.status('t1', 'mpesa', NOW)).toBe(
      'LIVE_PENDING_RELEASE',
    );
    expect(await hl.decisions.advertised('t1', 'mpesa', NOW)).toEqual([]);
    expect(advertisedOperations([toPolicyDecision(live as any)], NOW)).toEqual(
      [],
    );
    expect(
      await refusal(
        admitPaymentConnectionTest(
          hl.deps,
          't1',
          'mpesa',
          'mpesa',
          mpesaCreds({ is_sandbox: false }),
        ),
      ),
    ).toBe('release_authority_absent');
    const liveSaved = await custodyOnSave(
      hl.deps,
      't1',
      'mpesa',
      'mpesa',
      null,
      mpesaCreds({ is_sandbox: false }),
      NOW,
    );
    expect(liveSaved.report.provider_status).toBe('LIVE_PENDING_RELEASE');
    expect(liveSaved.enable_admitted).toBe(false);
    // secret placeholder: a connection test is refused and nothing is enabled
    for (const placeholder of ['********', 'change-me', '${PASSKEY}']) {
      const hp = harness([row()]);
      const creds = mpesaCreds({ passkey: placeholder });
      expect(
        await refusal(
          admitPaymentConnectionTest(hp.deps, 't1', 'mpesa', 'mpesa', creds),
        ),
      ).toBe('secret_placeholder');
      const out = await custodyOnSave(
        hp.deps,
        't1',
        'mpesa',
        'mpesa',
        null,
        creds,
        NOW,
      );
      expect(out.enable_admitted).toBe(false);
      expect(out.report.operations[0]).toMatchObject({
        admitted: false,
        reason: 'secret_placeholder',
      });
    }
  });
});
