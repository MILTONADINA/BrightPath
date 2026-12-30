/**
 * BPB-LMS-VIDEO-PROVIDER D2 anchors (Test Coverage Map):
 *   graph-lms-video-provider policy helper BP-BLUEPRINT-0663-AC-001 (FR-001, US-72.1)
 *   graph-lms-video-provider policy helper BP-BLUEPRINT-0664-AC-001 (FR-002, US-72.2)
 *   graph-lms-video-provider policy helper BP-BLUEPRINT-0665-AC-001 (FR-003, US-72.3)
 *   graph-lms-video-provider policy helper BP-BLUEPRINT-0666-AC-001 (FR-004, US-72.4)
 *   graph-lms-video-provider policy helper BP-BLUEPRINT-0667-AC-001 (FR-005, US-72.5)
 * Written per the 2026-11-10 owner order; not run by the coder.
 */
import { createHmac } from 'node:crypto';
import {
  JOIN_GRANT_MAX_TTL_SECONDS,
  RECORDING_REQUIREMENTS,
  VIDEO_APPROVAL_INPUTS,
  VIDEO_OPERATIONS,
  attendanceEffectOfParticipation,
  authenticateCallback,
  correlateCallback,
  decideScheduleReplay,
  evaluateJoin,
  evaluateRecordingStart,
  evaluateScheduleAuthority,
  evaluateVideoOperation,
  evaluateVideoProfile,
  findProviderSecretViolations,
  hashCapability,
  isOpaqueProviderIdentity,
  joinGrantExpiry,
  lessonVersionKey,
  mayPublishRecording,
  nextProviderAction,
  nextRecordingState,
  providerCorrelationKey,
  recordingAccessFromAbsence,
  sessionStateAfterProviderCall,
  type RecordingAuthorizationFacts,
  type RecordingRequirement,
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
    const sdkOnly: VideoProviderProfileFacts[] = VIDEO_OPERATIONS.map(
      (operation) => ({
        ...completeFacts(operation),
        account_ref: null,
        privacy_evidence_ref: '',
        accessibility_evidence_ref: '   ',
      }),
    );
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
      expect(
        evaluateVideoOperation(operation, completeFacts(operation)).enabled,
      ).toBe(true);
      for (const input of VIDEO_APPROVAL_INPUTS) {
        const verdict = evaluateVideoOperation(
          operation,
          omit(completeFacts(operation), input),
        );
        expect(verdict.enabled).toBe(false);
        expect(verdict.missing).toEqual([input]);
      }
    }
  });

  describe('BP-BLUEPRINT-0663-AC-001 one negative case per missing approval input', () => {
    const cases = VIDEO_OPERATIONS.flatMap((operation) =>
      VIDEO_APPROVAL_INPUTS.map((input) => [operation, input] as const),
    );

    it.each(cases)(
      '%s stays disabled and names %s when it is omitted',
      (operation, input) => {
        const verdict = evaluateVideoOperation(
          operation,
          omit(completeFacts(operation), input),
        );
        expect(verdict.enabled).toBe(false);
        expect(verdict.missing).toEqual([input]);
      },
    );

    it.each([...VIDEO_OPERATIONS])(
      '%s stays disabled while the kill switch is tripped',
      (operation) => {
        const verdict = evaluateVideoOperation(operation, {
          ...completeFacts(operation),
          kill_switch_tripped: true,
        });
        expect(verdict.enabled).toBe(false);
        expect(verdict.kill_switch_tripped).toBe(true);
        expect(verdict.missing).toEqual([]);
      },
    );

    it('evidence for one operation never enables another operation', () => {
      const verdicts = evaluateVideoProfile([completeFacts('schedule')]);
      expect(verdicts.find((v) => v.operation === 'schedule')?.enabled).toBe(
        true,
      );
      expect(verdicts.find((v) => v.operation === 'join')?.enabled).toBe(false);
      expect(verdicts.find((v) => v.operation === 'record')?.enabled).toBe(
        false,
      );
      expect(
        evaluateVideoOperation('join', completeFacts('schedule')).missing,
      ).toEqual([...VIDEO_APPROVAL_INPUTS]);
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
    expect(isOpaqueProviderIdentity('https://meet.example.test/j/1')).toBe(
      false,
    );
    expect(isOpaqueProviderIdentity('short')).toBe(false);
  });

  it('BP-BLUEPRINT-0664-AC-001: Lose the provider room-creation response and repeat scheduling', () => {
    const startsAt = new Date('2026-11-20T06:00:00.000Z');
    const endsAt = new Date('2026-11-20T06:40:00.000Z');
    // Given I am a current authorized teacher ...
    const teacher = {
      operationEnabled: true,
      hasCapability: true,
      assignmentCurrent: true,
      startsAt,
      endsAt,
    };
    expect(evaluateScheduleAuthority(teacher)).toBeNull();
    // (continued) a non-teacher or stale teacher is denied before any provider call.
    expect(
      evaluateScheduleAuthority({ ...teacher, assignmentCurrent: false }),
    ).toBe('assignment_not_current');
    expect(
      evaluateScheduleAuthority({ ...teacher, hasCapability: false }),
    ).toBe('capability_missing');
    expect(
      evaluateScheduleAuthority({ ...teacher, operationEnabled: false }),
    ).toBe('operation_disabled');
    expect(evaluateScheduleAuthority({ ...teacher, endsAt: startsAt })).toBe(
      'interval_invalid',
    );

    // The same lesson interval and audience always derive the same lesson
    // version and the same provider correlation key (never random).
    const interval = {
      tenantId: 't-1',
      organizationId: 'o-1',
      classSectionId: 'c-1',
      subjectId: 's-1',
      startsAt,
      endsAt,
      timezone: 'Africa/Nairobi',
    };
    expect(lessonVersionKey(interval)).toBe(lessonVersionKey({ ...interval }));
    expect(lessonVersionKey(interval)).not.toBe(
      lessonVersionKey({
        ...interval,
        endsAt: new Date('2026-11-20T06:50:00.000Z'),
      }),
    );
    expect(providerCorrelationKey('lesson-1', 1)).toBe(
      providerCorrelationKey('lesson-1', 1),
    );

    // A repeat with the same intent replays; another intent is already scheduled.
    const stored = { intent_id: 'intent-1', request_digest: 'digest-1' };
    expect(decideScheduleReplay(null, stored)).toBe('new');
    expect(decideScheduleReplay(stored, { ...stored })).toBe('replay');
    expect(
      decideScheduleReplay(stored, {
        intent_id: 'intent-2',
        request_digest: 'digest-1',
      }),
    ).toBe('already_scheduled');

    // The provider created a room but the response was lost: the timeout is
    // indeterminate (never success), and the repeat reconciles, never creates.
    const providerRooms = new Map<string, string>();
    let createEffects = 0;
    const correlation = providerCorrelationKey('lesson-1', 1);
    let state = null as ReturnType<typeof sessionStateAfterProviderCall> | null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const action = nextProviderAction(state);
      if (action === 'none') break;
      if (action === 'create') {
        if (!providerRooms.has(correlation)) {
          providerRooms.set(correlation, 'room_ref_00000001');
          createEffects += 1;
        }
        state = sessionStateAfterProviderCall({ kind: 'timeout' }); // response lost
        expect(state).toBe('indeterminate');
      } else {
        expect(action).toBe('reconcile');
        const ref = providerRooms.get(correlation);
        state = sessionStateAfterProviderCall(
          ref
            ? { kind: 'found', providerSessionRef: ref }
            : { kind: 'not_found' },
        );
      }
    }
    expect(state).toBe('reconciled');
    expect(createEffects).toBe(1);
    expect(providerRooms.size).toBe(1);
    expect(nextProviderAction('indeterminate')).toBe('reconcile');
    expect(nextProviderAction('failed')).toBe('reconcile');
    expect(nextProviderAction('reconciled')).toBe('none');

    // Each permitted participant receives a participant-specific short-lived
    // handoff; only its hash is ever stored.
    const now = new Date('2026-11-20T06:05:00.000Z');
    const joinFacts = {
      operationEnabled: true,
      isCurrentParticipant: true,
      sessionState: 'reconciled' as const,
      lessonEndsAt: endsAt,
      now,
    };
    expect(evaluateJoin(joinFacts)).toBeNull();
    expect(evaluateJoin({ ...joinFacts, sessionState: 'indeterminate' })).toBe(
      'session_not_reconciled',
    );
    expect(evaluateJoin({ ...joinFacts, isCurrentParticipant: false })).toBe(
      'not_a_participant',
    );
    expect(evaluateJoin({ ...joinFacts, operationEnabled: false })).toBe(
      'operation_disabled',
    );
    expect(evaluateJoin({ ...joinFacts, now: endsAt })).toBe('lesson_ended');
    expect(joinGrantExpiry(now, 86_400).getTime() - now.getTime()).toBe(
      JOIN_GRANT_MAX_TTL_SECONDS * 1000,
    );
    expect(joinGrantExpiry(now, 0).getTime() - now.getTime()).toBe(1000);
    const tokenA = 'handoff-token-for-learner-a';
    const tokenB = 'handoff-token-for-learner-b';
    expect(hashCapability(tokenA)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashCapability(tokenA)).not.toBe(hashCapability(tokenB));
    expect(hashCapability(tokenA)).not.toContain(tokenA);

    // A delivery failure to one recipient changes nothing about the reconciled
    // room: no second room, and nothing claims the meeting occurred.
    expect(nextProviderAction(state)).toBe('none');
    expect(createEffects).toBe(1);
  });

  it('BP-BLUEPRINT-0665-AC-001: Receive signed join and leave callbacks for a participant whose academic roster changed', () => {
    const mac = (secret: string, payload: Buffer, ts: number) =>
      `v1=${createHmac('sha256', secret).update(`${ts}.`).update(payload).digest('hex')}`;
    const now = new Date('2026-11-20T06:10:00.000Z');
    const ts = Math.floor(now.getTime() / 1000);
    const secrets = { current: 'current-webhook-secret', previous: null };
    const join = Buffer.from(
      '{"event_id":"evt-join","event_type":"participant.joined"}',
    );
    const leave = Buffer.from(
      '{"event_id":"evt-leave","event_type":"participant.left"}',
    );
    const auth = (rawBody: Buffer, signature: string, timestampSeconds = ts) =>
      authenticateCallback({
        rawBody,
        signature,
        timestampSeconds,
        secrets,
        now,
        mac,
      });

    // Signed join and leave callbacks authenticate on the exact raw body.
    expect(auth(join, mac(secrets.current, join, ts))).toBeNull();
    expect(auth(leave, mac(secrets.current, leave, ts))).toBeNull();
    // A forged callback is rejected, as is a correctly signed but stale one.
    expect(auth(join, mac('attacker-secret', join, ts))).toBe('bad_signature');
    expect(auth(leave, mac(secrets.current, join, ts))).toBe('bad_signature');
    expect(auth(join, mac(secrets.current, join, ts - 3600), ts - 3600)).toBe(
      'stale_timestamp',
    );
    expect(
      authenticateCallback({
        rawBody: join,
        signature: 'x',
        timestampSeconds: ts,
        secrets: null,
        now,
        mac,
      }),
    ).toBe('no_secret');
    expect(auth(Buffer.alloc(0), 'x')).toBe('no_raw_body');

    // The participant was removed from the roster during the lesson: the
    // authentic evidence is kept, labelled, and never becomes attendance.
    const authentic = {
      eventAlreadyRecorded: false,
      sessionFound: true,
      sessionMatchesClaimedLesson: true,
      participantInRoster: false,
    };
    expect(correlateCallback(authentic)).toBe('participant_not_in_roster');
    expect(correlateCallback({ ...authentic, participantInRoster: true })).toBe(
      'accepted',
    );
    // A replay and a wrongly correlated callback are rejected; an unknown
    // session is held, never applied.
    expect(
      correlateCallback({ ...authentic, eventAlreadyRecorded: true }),
    ).toBe('replay');
    expect(
      correlateCallback({ ...authentic, sessionMatchesClaimedLesson: false }),
    ).toBe('wrong_session');
    expect(correlateCallback({ ...authentic, sessionFound: false })).toBe(
      'held',
    );

    // Only the approved academic rule and an authorized human correction can
    // turn evidence into attendance: participation itself has no effect.
    expect(attendanceEffectOfParticipation()).toBe('none');
  });

  it('BP-BLUEPRINT-0666-AC-001: Start a recording without a lawful-purpose grant or after withdrawal', () => {
    const full: RecordingAuthorizationFacts = {
      operationEnabled: true,
      hostAuthorityCurrent: true,
      lawful_basis_ref: 'lawful_basis_0001',
      notice_ref: 'notice_ref_0001',
      audienceHasMinor: true,
      minor_protection_ref: 'minor_prot_0001',
      retention_ref: 'retention_0001',
      caption_ref: 'caption_ref_0001',
      provider_controls_ref: 'provider_ctl_0001',
      emergency_stop_ref: 'estop_ref_0001',
      withdrawn_at: null,
    };
    expect(evaluateRecordingStart(full).allowed).toBe(true);

    // Given no grant exists: recording is off and every requirement is missing.
    const none = evaluateRecordingStart(null);
    expect(none.allowed).toBe(false);
    expect(none.missing).toEqual([...RECORDING_REQUIREMENTS]);
    expect(
      evaluateRecordingStart({
        ...full,
        lawful_basis_ref: null,
        notice_ref: null,
      }).missing,
    ).toEqual(['lawful_basis', 'participant_notice']);

    // Or the grant was withdrawn: recording stays off.
    const withdrawn = evaluateRecordingStart({
      ...full,
      withdrawn_at: new Date(),
    });
    expect(withdrawn).toMatchObject({
      allowed: false,
      withdrawn: true,
      missing: ['lawful_basis'],
    });

    // Independently omitting each requirement keeps recording disabled.
    const omitted: Record<
      RecordingRequirement,
      Partial<RecordingAuthorizationFacts>
    > = {
      host_authority: { hostAuthorityCurrent: false },
      lawful_basis: { lawful_basis_ref: null },
      participant_notice: { notice_ref: '' },
      minor_protection: { minor_protection_ref: null },
      retention: { retention_ref: null },
      caption_or_transcript: { caption_ref: '  ' },
      provider_controls: { provider_controls_ref: null },
      emergency_stop: { emergency_stop_ref: null },
    };
    for (const requirement of RECORDING_REQUIREMENTS) {
      const verdict = evaluateRecordingStart({
        ...full,
        ...omitted[requirement],
      });
      expect(verdict.allowed).toBe(false);
      expect(verdict.missing).toEqual([requirement]);
    }
    // A disabled record operation keeps recording off whatever the grant says.
    expect(
      evaluateRecordingStart({ ...full, operationEnabled: false }),
    ).toMatchObject({
      allowed: false,
      operation_disabled: true,
    });

    // Recording running when consent is withdrawn stops immediately; the
    // emergency stop does the same; accepted bytes always enter quarantine.
    expect(nextRecordingState('recording', 'consent_withdrawn')).toBe(
      'emergency_stopped',
    );
    expect(nextRecordingState('recording', 'emergency_stop')).toBe(
      'emergency_stopped',
    );
    expect(nextRecordingState('recording', 'host_authority_lost')).toBe(
      'emergency_stopped',
    );
    expect(nextRecordingState('emergency_stopped', 'bytes_accepted')).toBe(
      'quarantined',
    );
    expect(nextRecordingState('stopped', 'bytes_accepted')).toBe('quarantined');
    expect(nextRecordingState('recording', 'bytes_accepted')).toBeNull();
    // Only a quarantined recording can be released, and only by publication.
    expect(nextRecordingState('emergency_stopped', 'publish')).toBeNull();
    expect(nextRecordingState('stopped', 'publish')).toBeNull();
    expect(nextRecordingState('quarantined', 'publish')).toBe('released');
    expect(
      mayPublishRecording({
        state: 'quarantined',
        authorizationWithdrawn: true,
      }),
    ).toBe(false);
    expect(
      mayPublishRecording({
        state: 'emergency_stopped',
        authorizationWithdrawn: false,
      }),
    ).toBe(false);
    expect(
      mayPublishRecording({
        state: 'quarantined',
        authorizationWithdrawn: false,
      }),
    ).toBe(true);

    // A learner who was absent obtains no recording-access grant by absence.
    expect(recordingAccessFromAbsence({ wasAbsent: true })).toBe(false);
  });
});
