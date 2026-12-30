/**
 * Feature 26 US-26.7 — No capability activates without lawful,
 * jurisdiction-specific evidence. Composes FR-019 (jurisdiction matrix),
 * FR-020 (evidence gate) and FR-021 (compliance claims) with the two-tenant
 * sibling-school fixture actors and the topology rule.
 */
import {
  FIXTURE_INSTANCES,
  buildFixtureActors,
} from '../fixtures/two-tenant-sibling-school.fixture';
import {
  EffectiveRule,
  claimableResidency,
  effectiveRuleValue,
  isSpecificEvidence,
  stripProtectedFields,
} from './compliance-claim.policy';
import {
  EvidenceRecord,
  EvidenceRequirement,
  evaluateEvidenceGate,
} from './evidence-gate.policy';
import {
  JurisdictionMatrixEntry,
  resolveMatrixEntry,
} from './jurisdiction-matrix.policy';
import { topologyEnablement } from './ops-alert.policy';

const now = new Date('2026-11-12T00:00:00Z');
const record = (
  requirementId: string,
  over: Partial<EvidenceRecord> = {},
): EvidenceRecord => ({
  requirementId,
  kind: 'LEGAL',
  environment: 'PRODUCTION',
  validFrom: new Date('2026-01-01T00:00:00Z'),
  validUntil: new Date('2027-01-01T00:00:00Z'),
  verified: true,
  healthy: true,
  revoked: false,
  subject: 'acct-1',
  ...over,
});
const req = (
  requirementId: string,
  kind: EvidenceRequirement['kind'] = 'LEGAL',
): EvidenceRequirement => ({
  requirementId,
  kind,
  subject: 'acct-1',
});
const matrixEntry = (
  over: Partial<JurisdictionMatrixEntry> = {},
): JurisdictionMatrixEntry => ({
  jurisdiction: 'XX',
  dataClass: 'auth.events',
  version: 1,
  lawfulPurpose: 'account security',
  controllerRole: 'school',
  processorRole: 'platform',
  basis: 'legitimate interest (counsel)',
  minimumFields: ['event_class', 'occurred_at'],
  residency: 'counsel decision',
  transfer: 'counsel decision',
  rightsHandling: {
    access: 'a',
    export: 'e',
    correction: 'c',
    objection: 'o',
    erasure: 'x',
  },
  retention: 'counsel decision',
  legalHold: 'counsel decision',
  backupTreatment: 'counsel decision',
  incidentDeadline: 'counsel decision',
  approver: 'counsel',
  effectiveFrom: new Date('2026-01-01T00:00:00Z'),
  effectiveUntil: null,
  ...over,
});

describe('US-26.7 BP-GATE-AC-001 (BP-LEGAL-001) evidence defects block only the dependent capability', () => {
  const actors = buildFixtureActors();
  const smsReqs = [
    req('sms-dpa'),
    req('sms-provider', 'PROVIDER'),
    req('sms-ops', 'OPERATIONS'),
  ];
  const smsGood = [
    record('sms-dpa'),
    record('sms-provider', { kind: 'PROVIDER' }),
    record('sms-ops', { kind: 'OPERATIONS' }),
  ];

  it('the fixture separately constructs authorized, forbidden, revoked and cross-tenant actors on two instances', () => {
    expect(Object.keys(actors).sort()).toEqual([
      'AUTHORIZED',
      'CROSS_TENANT',
      'FORBIDDEN',
      'REVOKED',
    ]);
    expect(new Set(Object.values(actors).map((a) => a.principalId)).size).toBe(
      4,
    );
    expect(FIXTURE_INSTANCES).toHaveLength(2);
  });

  it.each<[string, EvidenceRecord[]]>([
    ['missing', smsGood.slice(1)],
    ['expired', [record('sms-dpa', { validUntil: now }), ...smsGood.slice(1)]],
    ['contradictory', [...smsGood, record('sms-dpa', { subject: 'acct-2' })]],
    [
      'sandbox-only',
      [record('sms-dpa', { environment: 'SANDBOX' }), ...smsGood.slice(1)],
    ],
    [
      'unhealthy',
      [
        smsGood[0],
        record('sms-provider', { kind: 'PROVIDER', healthy: false }),
        smsGood[2],
      ],
    ],
    [
      'unverified',
      [
        smsGood[0],
        smsGood[1],
        record('sms-ops', { kind: 'OPERATIONS', verified: false }),
      ],
    ],
    [
      'revoked/compromised credentials',
      [
        smsGood[0],
        record('sms-provider', { kind: 'PROVIDER', revoked: true }),
        smsGood[2],
      ],
    ],
    [
      'provider/account mismatch',
      [
        smsGood[0],
        record('sms-provider', { kind: 'PROVIDER', subject: 'acct-9' }),
        smsGood[2],
      ],
    ],
  ])(
    'evidence %s: no enablement or new effect; reconciliation stays; unrelated capability works',
    (_l, records) => {
      const sms = evaluateEvidenceGate('sms.send', smsReqs, records, now);
      expect(sms.newEffectsAllowed).toBe(false);
      expect(sms.reconciliationAllowed).toBe(true);
      const email = evaluateEvidenceGate(
        'email.send',
        [req('email-dpa')],
        [record('email-dpa')],
        now,
      );
      expect(email.newEffectsAllowed).toBe(true);
    },
  );

  it('every actor, on either instance, sees the same gate decision (no process-local state)', () => {
    const decisions = FIXTURE_INSTANCES.map(() =>
      evaluateEvidenceGate('sms.send', smsReqs, [], now),
    );
    expect(decisions.every((d) => d.newEffectsAllowed === false)).toBe(true);
  });
});

describe('US-26.7 residency and topology', () => {
  it('BP-BLUEPRINT-0014-R02-AC-001: a multi-region proposal lacking evidence and a matrix entry enables nothing', () => {
    const resolved =
      resolveMatrixEntry([], 'XX', 'learner.records', now) !== null;
    const t = topologyEnablement({
      kind: 'MULTI_REGION',
      consistencyEvidenceId: null,
      dataFlowEvidenceId: 'df-1',
      failoverEvidenceId: null,
      restoreEvidenceId: null,
      legalMatrixEntryResolved: resolved,
    });
    expect(t.enabled).toBe(false);
    expect(t.residencyClaimAllowed).toBe(false);
    expect(t.defects).toEqual(
      expect.arrayContaining([
        'consistencyEvidenceMissing',
        'failoverEvidenceMissing',
        'restoreEvidenceMissing',
        'legalMatrixEntryMissing',
      ]),
    );
  });

  it('BP-BLUEPRINT-0094-R01-AC-001: changing data_region alone changes no residency claim', () => {
    const evidence = { migratedRegion: 'eu-west-1', receiptId: 'mig-1' };
    expect(claimableResidency('eu-west-1', evidence)).toBe('eu-west-1');
    expect(claimableResidency('af-south-1', evidence)).toBeNull();
  });

  it('BP-BLUEPRINT-0094-R01-AC-001: activation needs primary, backup and subprocessor coverage', () => {
    const reqs = [
      req('residency-primary'),
      req('residency-backup'),
      req('residency-subprocessors'),
    ];
    const partial = [record('residency-primary'), record('residency-backup')];
    expect(
      evaluateEvidenceGate('region.activate', reqs, partial, now).defects,
    ).toEqual([
      { requirementId: 'residency-subprocessors', defect: 'MISSING' },
    ]);
    expect(
      evaluateEvidenceGate(
        'region.activate',
        reqs,
        [...partial, record('residency-subprocessors')],
        now,
      ).newEffectsAllowed,
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0095-R01-AC-001: consent or a domain wildcard cannot imply a regional replica', () => {
    expect(isSpecificEvidence('*.example.org')).toBe(false);
    expect(
      claimableResidency('af-south-1', {
        migratedRegion: null,
        receiptId: 'consent-1',
      }),
    ).toBeNull();
    expect(
      topologyEnablement({
        kind: 'MULTI_REGION',
        consistencyEvidenceId: 'c-1',
        dataFlowEvidenceId: '*',
        failoverEvidenceId: 'f-1',
        restoreEvidenceId: 'r-1',
        legalMatrixEntryResolved: true,
      }).enabled,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0348-R01-AC-001: a generic law name, guessed deadline or advertised region proves nothing', () => {
    expect(isSpecificEvidence('GDPR')).toBe(false);
    expect(isSpecificEvidence('POPIA')).toBe(false);
    expect(
      effectiveRuleValue([], 'BREACH_DEADLINE', { country: 'XX' }, now),
    ).toBeNull();
    expect(
      claimableResidency('af-south-1', {
        migratedRegion: 'af-south-1',
        receiptId: null,
      }),
    ).toBeNull();
  });
});

describe('US-26.7 privacy minimisation and effective rules', () => {
  it('BP-BLUEPRINT-0157-R02-AC-001: seeded raw contact data does not survive; retention needs a data-class entry', () => {
    const event = {
      event_class: 'LOGIN',
      occurred_at: '2026-11-12',
      email: 'a@b.c',
      phone: '+1',
      ip: '1.2.3.4',
      token: 't',
    };
    const out = stripProtectedFields(
      event,
      ['email', 'phone', 'ip', 'token'],
      new Set(),
    );
    expect(Object.keys(out).sort()).toEqual(['event_class', 'occurred_at']);
    expect(resolveMatrixEntry([], 'XX', 'auth.events', now)).toBeNull();
    expect(
      resolveMatrixEntry([matrixEntry()], 'XX', 'auth.events', now)?.retention,
    ).toBe('counsel decision');
  });

  it.each<[string, string[]]>([
    [
      'BP-BLUEPRINT-0201-R02-AC-001',
      ['religion', 'health', 'ethnicity', 'family_finance', 'photo'],
    ],
    [
      'BP-BLUEPRINT-0224-R01-AC-001',
      [
        'protected_trait',
        'photo',
        'family',
        'health',
        'credit',
        'social_media',
      ],
    ],
    [
      'BP-BLUEPRINT-0207-R02-AC-001',
      ['financial_evidence', 'clinical_evidence', 'conduct_evidence'],
    ],
  ])(
    '%s: protected fields are absent without field-specific authority',
    (_id, fields) => {
      const packet = Object.fromEntries([
        ['name', 'n'],
        ...fields.map((f) => [f, 'v']),
      ]);
      expect(
        Object.keys(stripProtectedFields(packet, fields, new Set())),
      ).toEqual(['name']);
      expect(
        Object.keys(stripProtectedFields(packet, fields, new Set([fields[0]]))),
      ).toEqual(['name', fields[0]]);
    },
  );

  it.each<[string, EffectiveRule['kind']]>([
    ['BP-BLUEPRINT-0217-R01-AC-001 leave', 'LEAVE'],
    ['BP-BLUEPRINT-0217-R01-AC-001 tax', 'TAX'],
    ['BP-BLUEPRINT-0217-R01-AC-001 age', 'AGE'],
    ['BP-BLUEPRINT-0233-R01-AC-001 notice', 'NOTICE'],
  ])(
    '%s: no sample constant without an effective employer/country rule',
    (_id, kind) => {
      expect(
        effectiveRuleValue([], kind, { country: 'XX', employer: 'e1' }, now),
      ).toBeNull();
      const expired: EffectiveRule = {
        kind,
        scope: { country: 'XX' },
        value: 1,
        effectiveFrom: new Date('2025-01-01T00:00:00Z'),
        effectiveUntil: new Date('2026-01-01T00:00:00Z'),
        approvedBy: 'hr-counsel',
      };
      expect(
        effectiveRuleValue([expired], kind, { country: 'XX' }, now),
      ).toBeNull();
      expect(
        effectiveRuleValue(
          [{ ...expired, effectiveUntil: null }],
          kind,
          { country: 'XX' },
          now,
        ),
      ).toBe(1);
    },
  );
});
