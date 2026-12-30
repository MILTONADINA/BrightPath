/**
 * FR-008 schema-version migration cases for the JSON columns of the sign-up,
 * trial and commercial-policy tables (version 1 of each). A later version of
 * any of them has to keep these green or say how the stored version 1 document
 * is read. Each case is one stored document and the reader that guards it.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  CancellationPolicyDraftDto,
  SubscriptionPolicyDraftDto,
} from '../../commercial-policies/commercial-policy.dto';
import { requireSignupResult } from '../../school-signup/school-signup-result.helper';
import {
  requireAuditDetails,
  signupAudit,
  validateSignupPolicy,
} from '../../signup-safeguards/signup-policy.helper';
import { requireSignupCheckpoint } from '../../signup-safeguards/signup-progress.helper';
import { requireTrialPolicy } from '../../tenancy-lifecycle/trial-policy.helper';
import {
  JSON_EXTENSION_REGISTRY,
  reviewJsonColumns,
} from './json-boundary.helper';
import { parsePrismaModels } from './prisma-schema-parser.helper';

const COLUMNS = [
  'commercial_policy_drafts.terms',
  'school_signup_commits.result',
  'school_trial_lifecycle.policy',
  'signup_safeguard_audit.details',
  'signup_safeguard_policies.data',
  'signup_safeguard_registrations.checkpoint',
];
// Registry paths are repository-relative; the canonical mount carries backend/ only.
const backend = resolve(__dirname, '../../..');
const uuid = '00000000-0000-4000-8000-000000000001';

const result = {
  signupId: uuid,
  tenantId: uuid,
  rootOrganizationId: uuid,
  organizationId: uuid,
  schoolId: uuid,
  grantId: uuid,
  duplicateReviewRequired: false,
  trialStartsAt: '2026-12-22T12:00:00.000Z',
  trialEndsAt: '2027-01-21T12:00:00.000Z',
};
const safeguardPolicy = {
  version: 'practice-1',
  windowSeconds: 60,
  limits: { address: 1, mailbox: 1, device: 1, global: 1 },
  unconfirmedSeconds: 60,
  confirmedWithoutSchoolSeconds: 60,
  continuationSeconds: 60,
  trialSmsAllowance: 0,
};
const trialPolicy = {
  version: 'practice-price-v1',
  offerId: uuid,
  offerVersion: 1,
  graceDays: 14,
  smsAllowance: 0,
  trialReminderDays: [7, 3, 1],
  renewalReminderDays: [],
};

/** The keys the registry admits for one column. */
function registered(column: string): readonly string[] {
  const entry = JSON_EXTENSION_REGISTRY.find((e) => e.column === column);
  if (!entry) throw new Error(`${column} is not registered`);
  return entry.keys;
}

const draftErrors = (
  dto: typeof CancellationPolicyDraftDto | typeof SubscriptionPolicyDraftDto,
  body: object,
) =>
  validateSync(plainToInstance(dto, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  }).map((e) => e.property);

describe('FR-008 sign-up and commercial-policy JSON extensions, version 1', () => {
  it('registers each column with a validator, a named index and these cases', () => {
    const models = parsePrismaModels(
      readFileSync(resolve(backend, 'prisma/schema.prisma'), 'utf8'),
    );
    const findings = reviewJsonColumns(models, {
      fileExists: (path) =>
        path.startsWith('backend/') &&
        existsSync(resolve(backend, path.slice('backend/'.length))),
    }).filter((finding) => COLUMNS.includes(finding.subject));
    expect(findings).toEqual([]);
    for (const column of COLUMNS) {
      const entry = JSON_EXTENSION_REGISTRY.find((e) => e.column === column);
      expect(entry?.schemaVersion).toBe(1);
      expect(entry?.queriedKeys).toEqual([]);
    }
  });

  it('school_signup_commits.result: replays the stored version 1 answer and refuses any other shape', () => {
    expect(Object.keys(result).sort()).toEqual(
      [...registered('school_signup_commits.result')].sort(),
    );
    expect(requireSignupResult(result)).toEqual(result);
    const { grantId: _dropped, ...missing } = result;
    for (const broken of [
      null,
      {},
      missing,
      { ...result, role: 'owner' },
      { ...result, tenantId: 'another' },
      { ...result, duplicateReviewRequired: 'no' },
      { ...result, trialEndsAt: 'later' },
    ])
      expect(() => requireSignupResult(broken)).toThrow(
        'SCHOOL_SIGNUP_RESULT_INVALID',
      );
  });

  it('signup_safeguard_audit.details: each action writes only its own keys', () => {
    const second = { decisionId: uuid, actorId: uuid, reason: 'recorded' };
    expect([...Object.keys(second), 'claimId'].sort()).toEqual(
      [...registered('signup_safeguard_audit.details')].sort(),
    );
    expect(() =>
      requireAuditDetails('signup.second_trial_authorized', second),
    ).not.toThrow();
    expect(() =>
      requireAuditDetails('signup.trial_reserved', { claimId: uuid }),
    ).not.toThrow();
    expect(() => requireAuditDetails('signup.confirmed', {})).not.toThrow();
    for (const [action, details] of [
      ['signup.confirmed', { mailbox: 'person@example.test' }],
      ['signup.trial_reserved', { claimId: uuid, amount: 1 }],
      ['signup.trial_reserved', {}],
      ['signup.second_trial_authorized', { decisionId: uuid }],
    ] as const)
      expect(() => requireAuditDetails(action, details)).toThrow(
        'SIGNUP_AUDIT_DETAILS_INVALID',
      );
  });

  it('signup_safeguard_audit.details: the one writer refuses before it writes', async () => {
    const query = jest.fn().mockResolvedValue({ rows: [] });
    await expect(
      signupAudit({ query }, 'signup.confirmed', null, { note: 'x' }),
    ).rejects.toThrow('SIGNUP_AUDIT_DETAILS_INVALID');
    expect(query).not.toHaveBeenCalled();
    await signupAudit({ query }, 'signup.trial_reserved', null, {
      claimId: uuid,
    });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('signup_safeguard_policies.data: reads version 1 and refuses a broken limit', () => {
    expect(Object.keys(safeguardPolicy).sort()).toEqual(
      [...registered('signup_safeguard_policies.data')].sort(),
    );
    expect(() => validateSignupPolicy(safeguardPolicy)).not.toThrow();
    expect(() =>
      validateSignupPolicy({ ...safeguardPolicy, windowSeconds: 0 }),
    ).toThrow('SIGNUP_POLICY_INVALID');
  });

  it('signup_safeguard_registrations.checkpoint: holds the two references and nothing else', () => {
    const empty = { quoteRef: null, paymentAttemptRef: null };
    expect(Object.keys(empty).sort()).toEqual(
      [...registered('signup_safeguard_registrations.checkpoint')].sort(),
    );
    expect(() => requireSignupCheckpoint(empty)).not.toThrow();
    for (const broken of [
      { quoteRef: null },
      { ...empty, amount: '1' },
      { ...empty, quoteRef: 'x'.repeat(201) },
    ])
      expect(() => requireSignupCheckpoint(broken)).toThrow(
        'SIGNUP_CHECKPOINT_INVALID',
      );
  });

  it('school_trial_lifecycle.policy: reads version 1 and refuses a broken one', () => {
    expect(Object.keys(trialPolicy).sort()).toEqual(
      [...registered('school_trial_lifecycle.policy')].sort(),
    );
    expect(() => requireTrialPolicy(trialPolicy)).not.toThrow();
    expect(() =>
      requireTrialPolicy({ ...trialPolicy, smsAllowance: -1 }),
    ).toThrow('TRIAL_POLICY_UNAVAILABLE');
  });

  it('commercial_policy_drafts.terms: admits the two families and no other key', () => {
    const cancellation = {
      intent_id: 'i1',
      reason: 'practice',
      notice_period_days: 1,
      appeal_period_days: 1,
      reactivation_window_days: 1,
      retained_paths: [],
      source_ref: 'practice',
    };
    const subscription = {
      intent_id: 'i1',
      reason: 'practice',
      grace_period_hours: 1,
      notice_hours: 1,
      appeal_window_hours: 1,
      skew_tolerance_seconds: 1,
      outage_rule: 'extend_grace',
      allows_immediate_cancel: false,
      minimum_rights: [],
    };
    // The envelope columns are typed; everything else is the stored terms.
    const terms = [
      ...Object.keys(cancellation),
      ...Object.keys(subscription),
    ].filter((key) => !['intent_id', 'reason'].includes(key));
    expect([...new Set(terms)].sort()).toEqual(
      [...registered('commercial_policy_drafts.terms')].sort(),
    );
    expect(draftErrors(CancellationPolicyDraftDto, cancellation)).toEqual([]);
    expect(draftErrors(SubscriptionPolicyDraftDto, subscription)).toEqual([]);
    expect(
      draftErrors(SubscriptionPolicyDraftDto, { ...subscription, price: 1 }),
    ).toEqual(['price']);
  });
});
