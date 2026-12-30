/**
 * Feature 72 (BPB-LMS-VIDEO-PROVIDER) row spec FR-001 (BP-BLUEPRINT-0663-001):
 * each exact video-provider operation (schedule, join, record) is approved
 * independently by provider, account, country, age, privacy, accessibility,
 * credential custody, authenticated webhook and reconciliation, outage,
 * residency and retention, cost owner and kill switch. Omitting any input
 * leaves the dependent operation disabled and naming the missing evidence; a
 * provider brand or SDK supplies none of these facts.
 *
 * Written per the 2026-11-10 owner order; NOT run by the coder.
 */
import {
  VIDEO_APPROVAL_INPUTS,
  VIDEO_OPERATIONS,
  evaluateVideoOperation,
  evaluateVideoProfile,
  type VideoApprovalInput,
  type VideoOperation,
  type VideoProviderProfileFacts,
} from '../common/graph-lms-video-provider-policy-helper';
import {
  LMS_VIDEO_PROVIDER_DEPENDS_ON,
  LMS_VIDEO_PROVIDER_GRANTS,
  LMS_VIDEO_PROVIDER_OPERATIONS,
  LMS_VIDEO_RELEASE_PROFILE_LISTED,
  isLmsVideoProviderGranted,
  isVideoOperationListedByReleaseProfile,
} from '../common/capabilities/lms-video-provider.capabilities';
import {
  profileRowToFacts,
  toOperationStatus,
  type ProfileFactRow,
} from './lms-video-provider.helper';
import { SandboxVideoProviderAdapter } from './video-adapters/sandbox-video-provider.adapter';

const FIELD: Record<
  Exclude<VideoApprovalInput, 'release_profile'>,
  keyof ProfileFactRow
> = {
  provider: 'provider_ref',
  account: 'account_ref',
  country: 'country_code',
  age: 'age_policy_ref',
  privacy: 'privacy_evidence_ref',
  accessibility: 'accessibility_evidence_ref',
  credential_custody: 'custody_ref',
  webhook_reconciliation: 'webhook_reconciliation_ref',
  outage: 'outage_ref',
  residency_retention: 'residency_retention_ref',
  cost_owner: 'cost_owner_ref',
  kill_switch: 'kill_switch_ref',
};

function row(operation: string): ProfileFactRow {
  return {
    operation,
    provider_ref: 'prov_ref_0001',
    account_ref: 'acct_ref_0001',
    country_code: 'KE',
    age_policy_ref: 'age_ref_0001',
    privacy_evidence_ref: 'priv_ref_0001',
    accessibility_evidence_ref: 'a11y_ref_0001',
    custody_ref: 'cust_ref_0001',
    webhook_reconciliation_ref: 'hook_ref_0001',
    outage_ref: 'outg_ref_0001',
    residency_retention_ref: 'resd_ref_0001',
    cost_owner_ref: 'cost_ref_0001',
    kill_switch_ref: 'kill_ref_0001',
    kill_switch_tripped: false,
  };
}

/** Facts as if a signed profile listed the operation (to isolate one input). */
function listed(
  facts: VideoProviderProfileFacts | null,
): VideoProviderProfileFacts {
  expect(facts).not.toBeNull();
  return {
    ...(facts as VideoProviderProfileFacts),
    release_profile_lists_operation: true,
  };
}

describe('FR-001 each video operation is approved independently (BP-BLUEPRINT-0663-001)', () => {
  it('FR-001: complete stored evidence enables an operation only when a signed release profile lists it', () => {
    for (const operation of VIDEO_OPERATIONS) {
      const facts = profileRowToFacts(row(operation));
      // The release-profile fact never comes from the row (release 1 lists none).
      expect(facts?.release_profile_lists_operation).toBe(false);
      expect(evaluateVideoOperation(operation, facts)).toMatchObject({
        enabled: false,
        missing: ['release_profile'],
      });
      expect(evaluateVideoOperation(operation, listed(facts)).enabled).toBe(
        true,
      );
    }
    expect(LMS_VIDEO_RELEASE_PROFILE_LISTED.size).toBe(0);
    for (const operation of VIDEO_OPERATIONS) {
      expect(isVideoOperationListedByReleaseProfile(operation)).toBe(false);
    }
  });

  it('FR-001: a forged release-approval column on the stored row is ignored', () => {
    const forged = {
      ...row('schedule'),
      release_profile_lists_operation: true,
    } as ProfileFactRow;
    expect(profileRowToFacts(forged)?.release_profile_lists_operation).toBe(
      false,
    );
  });

  it.each(
    VIDEO_OPERATIONS.flatMap((operation) =>
      (Object.keys(FIELD) as (keyof typeof FIELD)[]).flatMap((input) =>
        [null, '', '   '].map((blank) => [operation, input, blank] as const),
      ),
    ),
  )(
    'FR-001: %s stays disabled and names %s when it is %p',
    (operation, input, blank) => {
      const facts = listed(
        profileRowToFacts({ ...row(operation), [FIELD[input]]: blank }),
      );
      const verdict = evaluateVideoOperation(operation, facts);
      expect(verdict.enabled).toBe(false);
      expect(verdict.missing).toEqual([input]);
      const status = toOperationStatus(verdict, true);
      expect(status.missing).toEqual([input]);
      expect(status.present).not.toContain(input);
    },
  );

  it('FR-001: several omitted inputs are all named, in the stable vocabulary order', () => {
    const facts = listed(
      profileRowToFacts({
        ...row('record'),
        outage_ref: null,
        account_ref: null,
        cost_owner_ref: null,
      }),
    );
    expect(evaluateVideoOperation('record', facts).missing).toEqual([
      'account',
      'outage',
      'cost_owner',
    ]);
  });

  it('FR-001: a tripped kill switch disables the operation even with every input present', () => {
    expect(Array.from(VIDEO_OPERATIONS).length).toBeGreaterThan(0);
    for (const operation of VIDEO_OPERATIONS) {
      const verdict = evaluateVideoOperation(
        operation,
        listed(
          profileRowToFacts({ ...row(operation), kill_switch_tripped: true }),
        ),
      );
      expect(verdict).toMatchObject({
        enabled: false,
        kill_switch_tripped: true,
        missing: [],
      });
    }
  });

  it("FR-001: one operation's evidence never enables another", () => {
    expect(Array.from(VIDEO_OPERATIONS).length).toBeGreaterThan(0);
    for (const source of VIDEO_OPERATIONS) {
      const facts = listed(profileRowToFacts(row(source)));
      const verdicts = evaluateVideoProfile([facts]);
      for (const verdict of verdicts) {
        expect(verdict.enabled).toBe(verdict.operation === source);
        if (verdict.operation !== source) {
          expect(verdict.missing).toEqual([...VIDEO_APPROVAL_INPUTS]);
        }
      }
      for (const other of VIDEO_OPERATIONS.filter((o) => o !== source)) {
        expect(
          evaluateVideoOperation(other as VideoOperation, facts).enabled,
        ).toBe(false);
      }
    }
  });

  it.each(['Zoom', 'Google Meet', 'Microsoft Teams', 'Jitsi'])(
    'FR-001: naming the listed candidate brand %s enables nothing and supplies no other input',
    (brand) => {
      const brandOnly = { ...row('schedule') } as unknown as Record<
        string,
        unknown
      >;
      expect(Object.values(FIELD).length).toBeGreaterThan(0);
      for (const field of Object.values(FIELD)) brandOnly[field] = null;
      brandOnly.provider_ref = brand;
      for (const operation of VIDEO_OPERATIONS) {
        const facts = listed(
          profileRowToFacts({
            ...(brandOnly as unknown as ProfileFactRow),
            operation,
          }),
        );
        const verdict = evaluateVideoOperation(operation, facts);
        expect(verdict.enabled).toBe(false);
        expect(verdict.missing).toEqual(
          VIDEO_APPROVAL_INPUTS.filter(
            (i) => i !== 'release_profile' && i !== 'provider',
          ),
        );
      }
    },
  );

  it('FR-001: an installed SDK adapter is not an approval input', async () => {
    // The sandbox adapter is "installed" and works, yet the verdict reads only
    // recorded evidence: with no row every input is missing.
    const adapter = new SandboxVideoProviderAdapter();
    await adapter.createRoom({
      accountRef: 'acct_sbx_0001',
      correlationKey: 'lesson:x:v1',
      startsAt: new Date('2026-11-20T06:00:00Z'),
      endsAt: new Date('2026-11-20T06:40:00Z'),
    });
    expect(Array.from(VIDEO_OPERATIONS).length).toBeGreaterThan(0);
    for (const operation of VIDEO_OPERATIONS) {
      expect(evaluateVideoOperation(operation, null)).toMatchObject({
        enabled: false,
        missing: [...VIDEO_APPROVAL_INPUTS],
      });
    }
  });

  it('FR-001: every provider-backed capability depends on exactly one approved operation and is granted to no role', () => {
    const ops = LMS_VIDEO_PROVIDER_OPERATIONS;
    expect(LMS_VIDEO_PROVIDER_DEPENDS_ON[ops.LESSON_SCHEDULE]).toBe('schedule');
    expect(LMS_VIDEO_PROVIDER_DEPENDS_ON[ops.LESSON_JOIN]).toBe('join');
    for (const capability of [
      ops.RECORDING_START,
      ops.RECORDING_STOP,
      ops.RECORDING_EMERGENCY_STOP,
      ops.RECORDING_CONSENT,
      ops.RECORDING_WITHDRAW,
      ops.RECORDING_PUBLISH,
    ]) {
      expect(LMS_VIDEO_PROVIDER_DEPENDS_ON[capability]).toBe('record');
    }
    for (const capability of Object.values(ops)) {
      expect(LMS_VIDEO_PROVIDER_GRANTS[capability]).toEqual([]);
      expect(
        isLmsVideoProviderGranted(capability, [
          'admin',
          'super_admin',
          'teacher',
          'principal',
        ]),
      ).toBe(false);
    }
  });

  it('FR-001: an unknown stored operation is never projected into facts', () => {
    expect(profileRowToFacts(row('screen_share'))).toBeNull();
  });
});
