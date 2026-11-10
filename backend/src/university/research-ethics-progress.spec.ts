// BPB-RESEARCH-SUPERVISION FR-007 / FR-008 / US-77.4 - ethics gate and progress.
import {
  evaluateCollectionWrite,
  evaluateProgressCheckIn,
  type EthicsSafetyApproval,
  type ProgressRule,
} from './research-ethics-progress.helper';

const T0 = Date.parse('2026-11-01T00:00:00Z');
const T_REVOKE = Date.parse('2026-11-08T12:00:00Z');
const T_AFTER = Date.parse('2026-11-08T13:00:00Z');

const approval = (
  overrides: Partial<EthicsSafetyApproval> = {},
): EthicsSafetyApproval => ({
  approvalId: 'eth-1',
  projectId: 'project-1',
  scope: ['people'],
  siteIds: ['site-a'],
  validFrom: T0,
  validTo: null,
  state: 'active',
  stateChangedAt: null,
  ...overrides,
});

const collect = (
  overrides: Partial<{
    subjects: (
      | 'people'
      | 'animals'
      | 'sensitive_data'
      | 'hazardous_work'
      | 'external_site'
    )[];
    siteIds: string[];
    at: number;
    projectId: string;
  }> = {},
) => ({
  projectId: 'project-1',
  subjects: ['people'] as (
    'people' | 'animals' | 'sensitive_data' | 'hazardous_work' | 'external_site'
  )[],
  siteIds: ['site-a'],
  at: T_AFTER,
  ...overrides,
});

describe('research supervision FR-007 ethics and safety scope gate', () => {
  it('FR-007 allows collection only inside the exact approved subject class and site', () => {
    expect(evaluateCollectionWrite([approval()], collect())).toEqual({
      allowed: true,
    });
    expect(
      evaluateCollectionWrite([approval()], collect({ subjects: ['animals'] })),
    ).toMatchObject({
      allowed: false,
      code: 'AUTHORITY_MISSING',
      pendingDecision: 'ethics approval',
    });
    expect(
      evaluateCollectionWrite([approval()], collect({ siteIds: ['site-b'] })),
    ).toMatchObject({
      allowed: false,
    });
  });

  it('FR-007 denies collection for another project', () => {
    expect(
      evaluateCollectionWrite(
        [approval()],
        collect({ projectId: 'project-2' }),
      ),
    ).toMatchObject({
      allowed: false,
    });
  });
});

describe('research supervision US-77.4 revocation stops new collection before effect', () => {
  it('US-77.4 fails a collection after ethics is revoked, even when a draft progress save came earlier', () => {
    // The draft progress save happened at T0+ (before revocation) and is not collection.
    const revoked = approval({ state: 'revoked', stateChangedAt: T_REVOKE });
    expect(
      evaluateCollectionWrite([revoked], collect({ at: T_AFTER })),
    ).toEqual({
      allowed: false,
      code: 'ETHICS_SCOPE_REVOKED',
      reviewRequired: true,
      pendingDecision: null,
    });
  });

  it('US-77.4 keeps collection valid before the recorded revocation instant', () => {
    const revoked = approval({ state: 'revoked', stateChangedAt: T_REVOKE });
    expect(
      evaluateCollectionWrite([revoked], collect({ at: T_REVOKE - 1 })),
    ).toEqual({ allowed: true });
  });

  it('US-77.4 denies collection during a suspension and after the approval window closes', () => {
    const suspended = approval({
      state: 'suspended',
      stateChangedAt: T_REVOKE,
    });
    expect(
      evaluateCollectionWrite([suspended], collect({ at: T_AFTER })),
    ).toMatchObject({
      code: 'ETHICS_SCOPE_REVOKED',
      reviewRequired: true,
    });
    const expired = approval({ validTo: T_REVOKE });
    expect(
      evaluateCollectionWrite([expired], collect({ at: T_AFTER })),
    ).toMatchObject({
      allowed: false,
      code: 'AUTHORITY_MISSING',
    });
  });
});

describe('research supervision FR-008 progress check-ins at the programme frequency', () => {
  const rule: ProgressRule = {
    version: 'pg-progress-v2',
    frequencyDays: 21,
    minimumAudience: ['student_self', 'supervisor_assigned'],
  };
  const DAY = 24 * 60 * 60 * 1000;

  it('FR-008 schedules the next check-in at the programme frequency with no quarterly default', () => {
    expect(evaluateProgressCheckIn(rule, T0, T0)).toEqual({
      ok: true,
      dueAt: T0 + 21 * DAY,
      audience: ['student_self', 'supervisor_assigned'],
    });
  });

  it('FR-008 refuses to record progress when the programme has not configured a frequency', () => {
    expect(evaluateProgressCheckIn(null, null, T0)).toEqual({
      ok: false,
      code: 'RULE_NOT_CONFIGURED',
    });
    expect(
      evaluateProgressCheckIn({ ...rule, frequencyDays: null }, null, T0),
    ).toEqual({ ok: false, code: 'RULE_NOT_CONFIGURED' });
    expect(
      evaluateProgressCheckIn({ ...rule, frequencyDays: 90.5 }, null, T0),
    ).toEqual({ ok: false, code: 'RULE_NOT_CONFIGURED' });
  });
});
