/**
 * BPB-LMS-VIDEO-PROVIDER D2 anchors (Test Coverage Map):
 *   graph-lms-video-provider policy helper BP-BLUEPRINT-0663-AC-001 (FR-001, US-72.1)
 *   graph-lms-video-provider policy helper BP-BLUEPRINT-0667-AC-001 (FR-005, US-72.5)
 */
import {
  VIDEO_APPROVAL_INPUTS,
  VIDEO_OPERATIONS,
  evaluateVideoOperation,
  evaluateVideoProfile,
  findProviderSecretViolations,
  isOpaqueProviderIdentity,
  type VideoApprovalInput,
  type VideoOperation,
  type VideoProviderProfileFacts,
} from './graph-lms-video-provider-policy-helper';

const INPUT_FIELD: Record<
  Exclude<VideoApprovalInput, 'release_profile'>,
  keyof VideoProviderProfileFacts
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

function completeFacts(operation: VideoOperation): VideoProviderProfileFacts {
  return {
    operation,
    release_profile_lists_operation: true,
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

function omit(
  facts: VideoProviderProfileFacts,
  input: VideoApprovalInput,
): VideoProviderProfileFacts {
  if (input === 'release_profile') {
    return { ...facts, release_profile_lists_operation: false };
  }
  return { ...facts, [INPUT_FIELD[input]]: null };
}

describe('graph-lms-video-provider policy helper', () => {
  it('BP-BLUEPRINT-0663-AC-001: Install a video SDK without current provider account, privacy or accessibility evidence', () => {
    // Given an SDK is "installed" and a brand is named, but no account,
    // privacy or accessibility evidence is recorded.
    const sdkOnly: VideoProviderProfileFacts[] = VIDEO_OPERATIONS.map((operation) => ({
      ...completeFacts(operation),
      account_ref: null,
      privacy_evidence_ref: '',
      accessibility_evidence_ref: '   ',
    }));
    const verdicts = evaluateVideoProfile(sdkOnly);
    // Then no schedule, join or record operation is enabled ...
    expect(verdicts.map((v) => v.operation)).toEqual([...VIDEO_OPERATIONS]);
    for (const verdict of verdicts) {
      expect(verdict.enabled).toBe(false);
      // ... and the denial names exactly the missing evidence.
      expect(verdict.missing).toEqual(['account', 'privacy', 'accessibility']);
    }

    // A provider brand supplies none of the inputs: no row means all missing.
    for (const operation of VIDEO_OPERATIONS) {
      const none = evaluateVideoOperation(operation, null);
      expect(none.enabled).toBe(false);
      expect(none.missing).toEqual([...VIDEO_APPROVAL_INPUTS]);
    }
    expect(evaluateVideoProfile([]).every((v) => !v.enabled)).toBe(true);

    // Each omitted input independently keeps its dependent operation disabled.
    for (const operation of VIDEO_OPERATIONS) {
      expect(evaluateVideoOperation(operation, completeFacts(operation)).enabled).toBe(true);
      for (const input of VIDEO_APPROVAL_INPUTS) {
        const verdict = evaluateVideoOperation(operation, omit(completeFacts(operation), input));
        expect(verdict.enabled).toBe(false);
        expect(verdict.missing).toEqual([input]);
      }
    }
  });

  describe('BP-BLUEPRINT-0663-AC-001 one negative case per missing approval input', () => {
    const cases = VIDEO_OPERATIONS.flatMap((operation) =>
      VIDEO_APPROVAL_INPUTS.map((input) => [operation, input] as const),
    );

    it.each(cases)('%s stays disabled and names %s when it is omitted', (operation, input) => {
      const verdict = evaluateVideoOperation(operation, omit(completeFacts(operation), input));
      expect(verdict.enabled).toBe(false);
      expect(verdict.missing).toEqual([input]);
    });

    it.each([...VIDEO_OPERATIONS])('%s stays disabled while the kill switch is tripped', (operation) => {
      const verdict = evaluateVideoOperation(operation, {
        ...completeFacts(operation),
        kill_switch_tripped: true,
      });
      expect(verdict.enabled).toBe(false);
      expect(verdict.kill_switch_tripped).toBe(true);
      expect(verdict.missing).toEqual([]);
    });

    it('evidence for one operation never enables another operation', () => {
      const verdicts = evaluateVideoProfile([completeFacts('schedule')]);
      expect(verdicts.find((v) => v.operation === 'schedule')?.enabled).toBe(true);
      expect(verdicts.find((v) => v.operation === 'join')?.enabled).toBe(false);
      expect(verdicts.find((v) => v.operation === 'record')?.enabled).toBe(false);
      expect(evaluateVideoOperation('join', completeFacts('schedule')).missing).toEqual([
        ...VIDEO_APPROVAL_INPUTS,
      ]);
    });
  });

  it('BP-BLUEPRINT-0667-AC-001: Serialize course or timetable records containing join secrets or raw recording URLs', () => {
    // Given a course record and a timetable record carrying a join password
    // and a raw recording storage URL.
    const course = {
      id: 'c0a8f0d2-2d7b-4f3e-9a51-0e3b1c2d4e5f',
      title: 'Algebra',
      join_password: 'hunter2',
      materials: [
        {
          id: 'm1',
          external_url:
            'https://storage.example.test/rec/lesson.mp4?X-Amz-Signature=abc123&X-Amz-Expires=600',
        },
      ],
    };
    const timetable = {
      id: 't1',
      meeting_url: 'https://meet.example.test/j/123?pwd=secret',
      'Recording-URL': 'https://cdn.example.test/raw/recording.mp4',
      notes: 'https://user:pass@video.example.test/room',
    };

    // When contract validation runs, then both are rejected by path ...
    const courseViolations = findProviderSecretViolations(course);
    expect(courseViolations).toEqual(
      expect.arrayContaining([
        { path: '$.join_password', reason: 'forbidden_key' },
        { path: '$.materials[0].external_url', reason: 'secret_url' },
      ]),
    );
    const timetableViolations = findProviderSecretViolations(timetable);
    expect(timetableViolations).toEqual(
      expect.arrayContaining([
        { path: '$.meeting_url', reason: 'forbidden_key' },
        { path: '$.Recording-URL', reason: 'forbidden_key' },
        { path: '$.notes', reason: 'secret_url' },
      ]),
    );

    // ... in favour of opaque provider identities, which pass.
    const opaque = {
      id: 't1',
      video_lesson_ref: 'lesson_5f2c9a0e1b7d',
      provider_session_ref: 'sess:9b1e7c2a4d',
      meeting_url: null,
      join_password: '',
      external_url: 'https://www.example.test/reading-list',
    };
    expect(findProviderSecretViolations(opaque)).toEqual([]);
    expect(isOpaqueProviderIdentity(opaque.video_lesson_ref)).toBe(true);
    expect(isOpaqueProviderIdentity(opaque.provider_session_ref)).toBe(true);
    expect(isOpaqueProviderIdentity('https://meet.example.test/j/1')).toBe(false);
    expect(isOpaqueProviderIdentity('short')).toBe(false);
  });
});
