import { legacyColumnGauge } from './legacy-credential.helper';
import { LegacyCredentialInventoryService } from './legacy-credential-inventory.service';
import { CustodyEvidenceReceiptService } from './custody-evidence-receipt.service';
import { SessionCustodyReadinessService } from './session-custody-readiness.service';
import { custodyFakeDb } from './session-custody-fake-db.spec-helper';
import {
  ALLOWED_METRIC_LABELS,
  SESSION_CUSTODY_METRIC_NAMES,
  assertMetricLabels,
  observeCustodyReceipt,
  recordCustodyVerdict,
  renderSessionCustodyMetrics,
  resetSessionCustodyMetrics,
  setLegacyColumnsPresent,
  setSecurityParameterUnbound,
  setSessionCustodyMetricSink,
  snapshotSessionCustodyMetrics,
} from './session-custody-metrics.helper';

const NOW = new Date('2026-11-12T00:00:00Z');
const OPERATOR = '99999999-2222-4333-8444-555555555555';
const value = (name: string, labels: Record<string, string> = {}) =>
  snapshotSessionCustodyMetrics(NOW).find(
    (s) =>
      s.name === name && JSON.stringify(s.labels) === JSON.stringify(labels),
  )?.value;

describe('BPA-SESSION-CUSTODY Observability signals (US-34.1, US-34.2)', () => {
  beforeEach(() => {
    resetSessionCustodyMetrics();
    setSessionCustodyMetricSink(null);
  });

  it('US-34.1 counts custody verdicts per closed verdict label and refuses any other label value', () => {
    recordCustodyVerdict('rejected');
    recordCustodyVerdict('rejected');
    recordCustodyVerdict('proposal');
    expect(value('custody_claim_verdict_total', { verdict: 'rejected' })).toBe(
      2,
    );
    expect(value('custody_claim_verdict_total', { verdict: 'proposal' })).toBe(
      1,
    );
    expect(value('custody_claim_verdict_total', { verdict: 'accepted' })).toBe(
      0,
    );
    expect(() => recordCustodyVerdict('tenant-1')).toThrow();
  });

  it('US-34.2 exposes the current unbound-constant count of the latest comparison', () => {
    expect(value('security_parameter_unbound_total')).toBeUndefined();
    setSecurityParameterUnbound(2);
    expect(value('security_parameter_unbound_total')).toBe(2);
    setSecurityParameterUnbound(0);
    expect(value('security_parameter_unbound_total')).toBe(0);
  });

  it('US-34.3 legacy_credential_columns_present is a 0/1 gauge per column', () => {
    setLegacyColumnsPresent(
      legacyColumnGauge([
        {
          column: 'password_hash',
          present: true,
          nonNullCount: 4,
          privileges: [],
        },
        {
          column: 'two_factor_secret',
          present: false,
          nonNullCount: null,
          privileges: [],
        },
      ]),
    );
    expect(
      value('legacy_credential_columns_present', { column: 'password_hash' }),
    ).toBe(1);
    expect(
      value('legacy_credential_columns_present', {
        column: 'two_factor_secret',
      }),
    ).toBe(0);
  });

  it('US-34.1 custody_evidence_receipt_age_seconds tracks the newest receipt', () => {
    observeCustodyReceipt(new Date('2026-11-11T23:00:00Z'));
    observeCustodyReceipt(new Date('2026-11-11T20:00:00Z'));
    expect(value('custody_evidence_receipt_age_seconds')).toBe(3600);
  });

  it('US-34.1 labels carry no tenant, school or principal identifier', () => {
    expect(ALLOWED_METRIC_LABELS).toEqual(['verdict', 'column']);
    for (const label of [
      'tenant_id',
      'school_id',
      'organization_id',
      'user_id',
      'principal',
    ]) {
      expect(() => assertMetricLabels({ [label]: 'x' })).toThrow();
    }
    recordCustodyVerdict('no_claim');
    setSecurityParameterUnbound(1);
    observeCustodyReceipt(NOW);
    const text = renderSessionCustodyMetrics(NOW);
    for (const line of text.split('\n')) {
      const name = line.split(/[{ ]/)[0];
      expect(SESSION_CUSTODY_METRIC_NAMES).toContain(name);
      const labels = /\{([^}]*)\}/.exec(line)?.[1] ?? '';
      for (const pair of labels ? labels.split(',') : []) {
        expect(ALLOWED_METRIC_LABELS).toContain(pair.split('=')[0]);
      }
    }
  });

  it('US-34.2 the readiness service emits the unbound count and receipt age; a store outage emits nothing and fails closed', async () => {
    const lines: string[] = [];
    setSessionCustodyMetricSink((l) => lines.push(l));
    const profile = {
      profileId: 'FIRST_SCHOOL_PORTAL_V1',
      version: 1,
      evidenceMaxAgeSeconds: 3600,
      parameters: {
        entries: { 'bff.session.idle_seconds': { min: 60, max: 3600 } },
        required_provider_features: [],
      },
    };
    const env = {
      SECURITY_PROFILE_ID: 'FIRST_SCHOOL_PORTAL_V1',
      SECURITY_PROFILE_VERSION: '1',
      BFF_IDLE_TIMEOUT_SECONDS: '3600',
      BFF_PROVIDER_TIMEOUT_MS: '99999',
    };
    const receipts = {
      latest: jest
        .fn()
        .mockResolvedValue({ created_at: new Date('2026-11-11T23:30:00Z') }),
    };
    const ok = new SessionCustodyReadinessService(
      { loadBound: jest.fn().mockResolvedValue(profile) } as never,
      receipts as never,
    );
    const block = await ok.getCustodyBlock(env, NOW);
    expect(value('security_parameter_unbound_total')).toBe(
      block.unboundConstants,
    );
    expect(value('custody_evidence_receipt_age_seconds')).toBe(1800);
    expect(lines.join('\n')).not.toContain('99999');

    resetSessionCustodyMetrics();
    const down = new SessionCustodyReadinessService(
      {
        loadBound: jest.fn().mockRejectedValue(new Error('store down')),
      } as never,
      receipts as never,
    );
    await expect(down.getCustodyBlock(env, NOW)).resolves.toMatchObject({
      evaluated: false,
      activationAllowed: false,
    });
    expect(value('security_parameter_unbound_total')).toBeUndefined();
  });

  it('US-34.3 the inventory run sets the legacy-column gauge from its facts', async () => {
    const db = custodyFakeDb();
    const svc = new LegacyCredentialInventoryService(
      db as never,
      new CustodyEvidenceReceiptService(db as never),
    );
    await svc.run({ operatorId: OPERATOR });
    expect(
      value('legacy_credential_columns_present', { column: 'password_hash' }),
    ).toBe(1);
    expect(
      value('legacy_credential_columns_present', {
        column: 'two_factor_secret',
      }),
    ).toBe(1);
    expect(value('custody_evidence_receipt_age_seconds')).toBeDefined();
  });
});
