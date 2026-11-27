// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  BACKUP_HEARTBEAT_MAX_AGE_MS,
  INCIDENT_LIFECYCLE_PHASES,
  INCIDENT_STATES,
  RESTORE_RECEIPT_MAX_AGE_MS,
  TRACKED_ITEMS,
  classifyRetry,
  deadlineState,
  effectsRestoredOver,
  evaluateDeviceSignal,
  evaluateIncidentAccess,
  evaluateIncidentTransition,
  evaluateRecoveryRehearsal,
  evaluateReleaseSecurity,
  evaluateScanResult,
  findDeviceStatusFields,
  incidentClosable,
  nextIncidentStates,
  projectIncidentView,
  reconcileEffect,
  resolveNotificationDeadline,
  scrubDeviceStatusFields,
  validateIncidentGrant,
  type IncidentAccessGrant,
  type IncidentFacts,
  type IncidentState,
  type OperationRetryDeclaration,
  type RecoveryRehearsalReceipt,
  type ReleaseSecurityInput,
  type SecurityScanResult,
  type TrackedItem,
} from './graph-security-operations-incidents-policy-helper';

const NOW = new Date('2026-11-10T12:00:00.000Z');
const ago = (ms: number) => new Date(NOW.getTime() - ms);
const HOUR = 60 * 60 * 1000;
const DIGEST = 'sha256:artifact-a';
const PROFILE = 'FIRST_SCHOOL_PORTAL_V1';

const resolvedItems = (): Record<TrackedItem, 'RESOLVED'> =>
  Object.fromEntries(TRACKED_ITEMS.map((k) => [k, 'RESOLVED'])) as Record<
    TrackedItem,
    'RESOLVED'
  >;

const incident = (overrides: Partial<IncidentFacts> = {}): IncidentFacts => ({
  state: 'REPORTED',
  version: 1,
  suspectedOrConfirmed: 'SUSPECTED',
  accountVerified: false,
  scopeUncertain: true,
  items: resolvedItems(),
  notificationDecision: null,
  ...overrides,
});

describe('BPB-SECURITY-OPERATIONS-INCIDENTS policy', () => {
  it('BP-BLUEPRINT-0436-AC-001 Effect timed out after provider success is reconciled after a snapshot restore', () => {
    const declaration: OperationRetryDeclaration = {
      operationId: 'payments.charge',
      effectClass: 'NON_IDEMPOTENT_EXTERNAL',
      maxAttempts: 3,
      timeoutMs: 10_000,
      circuit: { failureThreshold: 5, openMs: 60_000 },
      disabled: false,
    };
    // The timed-out effect is never retried: it becomes INDETERMINATE.
    expect(
      classifyRetry({
        declaration,
        attempt: 1,
        lastOutcome: 'TIMEOUT',
        circuitOpen: false,
      }),
    ).toEqual({
      decision: 'MARK_INDETERMINATE',
      reason: 'possibly_completed_effect',
    });
    expect(
      classifyRetry({
        declaration: null,
        attempt: 1,
        lastOutcome: 'TIMEOUT',
        circuitOpen: false,
      }).decision,
    ).toBe('UNDECLARED');
    expect(
      classifyRetry({
        declaration: { ...declaration, effectClass: 'READ' },
        attempt: 1,
        lastOutcome: 'TIMEOUT',
        circuitOpen: false,
      }).decision,
    ).toBe('RETRY');

    // The snapshot predates the commit, so the effect is listed for repair.
    const snapshotAt = ago(2 * HOUR);
    const effects = [
      { idempotencyKey: 'k-1', committedAt: ago(HOUR) },
      { idempotencyKey: 'k-0', committedAt: ago(3 * HOUR) },
    ];
    expect(
      effectsRestoredOver(snapshotAt, effects).map((e) => e.idempotencyKey),
    ).toEqual(['k-1']);

    // Reconciliation matches the ORIGINAL identity and never re-issues.
    const rec = reconcileEffect({
      operationId: 'payments.charge',
      idempotencyKey: 'k-1',
      localState: 'INDETERMINATE',
      providerRecords: [
        {
          idempotencyKey: 'k-other',
          providerReference: 'p-9',
          status: 'SUCCEEDED',
        },
        {
          idempotencyKey: 'k-1',
          providerReference: 'p-1',
          status: 'SUCCEEDED',
        },
      ],
    });
    expect(rec).toMatchObject({
      state: 'RECONCILED',
      action: 'MATCHED',
      providerReference: 'p-1',
      reissue: false,
    });
    expect(
      reconcileEffect({
        operationId: 'x',
        idempotencyKey: 'k-1',
        localState: 'INDETERMINATE',
        providerRecords: null,
      }),
    ).toMatchObject({
      state: 'INDETERMINATE',
      action: 'AWAIT_PROVIDER',
      reissue: false,
    });
    expect(
      reconcileEffect({
        operationId: 'x',
        idempotencyKey: 'k-1',
        localState: 'INDETERMINATE',
        providerRecords: [],
      }).action,
    ).toBe('MANUAL_REPAIR');

    // The rehearsal receipt records measured RTO/RPO against the targets and digest.
    const receipt: RecoveryRehearsalReceipt = {
      artifactDigest: DIGEST,
      recoveryClass: 'BACKUP_RESTORE',
      scenario: 'timeout-after-provider-success',
      failureAt: ago(3 * HOUR),
      lastRecoverablePointAt: ago(5 * HOUR),
      serviceRestoredAt: ago(2 * HOUR),
      recordedAt: ago(HOUR),
      effectsReconciled: 1,
      effectsReissued: 0,
      evidenceRef: 'evidence://drill-1',
      realArtifact: true,
      signalRef: 'restore_duration_seconds',
      runbookRef: 'docs/runbooks/restore.md',
    };
    const ctx = { artifactDigest: DIGEST, now: NOW, heartbeatAt: ago(HOUR) };
    const targets = { rtoSeconds: 4 * 3600, rpoSeconds: 24 * 3600 };
    const met = evaluateRecoveryRehearsal(receipt, targets, ctx);
    expect(met).toMatchObject({
      verdict: 'MET',
      measuredRtoSeconds: 3600,
      measuredRpoSeconds: 7200,
      claimableRtoSeconds: 5400,
      claimable: true,
    });
    expect(
      evaluateRecoveryRehearsal(
        receipt,
        { rtoSeconds: null, rpoSeconds: null },
        ctx,
      ),
    ).toMatchObject({
      verdict: 'UNAVAILABLE',
      reasons: ['targets_undecided'],
      claimable: false,
    });
    expect(
      evaluateRecoveryRehearsal(
        { ...receipt, effectsReissued: 1 },
        targets,
        ctx,
      ).verdict,
    ).toBe('MISSED');
    expect(
      evaluateRecoveryRehearsal(
        { ...receipt, recordedAt: ago(RESTORE_RECEIPT_MAX_AGE_MS + 1) },
        targets,
        ctx,
      ).reasons,
    ).toContain('stale_receipt');
    expect(
      evaluateRecoveryRehearsal(receipt, targets, {
        ...ctx,
        artifactDigest: 'sha256:other',
      }).reasons,
    ).toContain('artifact_mismatch');
    expect(evaluateRecoveryRehearsal(null, targets, ctx).reasons).toEqual([
      'missing_receipt',
    ]);
    const red = evaluateRecoveryRehearsal(receipt, targets, {
      ...ctx,
      heartbeatAt: ago(BACKUP_HEARTBEAT_MAX_AGE_MS + 1),
    });
    expect(red).toMatchObject({ verdict: 'MET', claimable: false });
    expect(red.reasons).toContain('heartbeat_red');
  });

  it('BP-BLUEPRINT-0437-AC-001 Forged rooted and not-rooted claims neither grant privilege nor remove recovery', () => {
    for (const claims of [
      { rooted: true },
      { rooted: false },
      { jailbroken: 'yes' },
      null,
    ]) {
      const v = evaluateDeviceSignal(claims, null);
      expect(v).toMatchObject({
        authorityEffect: 'NONE',
        deny: false,
        recoveryAvailable: true,
        response: null,
      });
    }
    expect(evaluateDeviceSignal({ rooted: true }, null)).toEqual(
      evaluateDeviceSignal({ rooted: false }, null),
    );
  });

  it('BP-BLUEPRINT-0437-FRESH008-AC-001 Rooted, not-rooted and debug flags on an ordinary journey do not cause blanket denial', () => {
    const policy = {
      policyId: 'device-risk',
      policyVersion: '1',
      responseRef: 'profile://device-risk/step-up',
      falsePositivePath: 'support://device-false-positive',
      recovery: 'accessible-identity-recovery',
    };
    for (const claims of [
      { rooted: true },
      { rooted: false },
      { debug: true },
    ]) {
      expect(evaluateDeviceSignal(claims, null).deny).toBe(false);
      const withPolicy = evaluateDeviceSignal(claims, policy);
      expect(withPolicy.deny).toBe(false);
      expect(withPolicy.recoveryAvailable).toBe(true);
    }
    expect(evaluateDeviceSignal({ rooted: true }, policy).response).toEqual({
      policyId: 'device-risk',
      policyVersion: '1',
      responseRef: 'profile://device-risk/step-up',
      falsePositivePath: 'support://device-false-positive',
      recovery: 'accessible-identity-recovery',
    });
    const incomplete = evaluateDeviceSignal(
      { rooted: true },
      { ...policy, falsePositivePath: '' },
    );
    expect(incomplete).toMatchObject({
      response: null,
      policyRefusal: 'policy_incomplete',
      deny: false,
    });
    const noRef = evaluateDeviceSignal(
      { debug: true },
      { ...policy, responseRef: '' },
    );
    expect(noRef).toMatchObject({ response: null, deny: false });
  });

  it('BP-BLUEPRINT-0437-FRESH008-AC-002 Device-status canaries are never emitted or retained', () => {
    const payload = {
      outcome: 'SUCCEEDED',
      contexts: {
        os: { name: 'Android', rooted: true, version: '14' },
        device: { model: 'Pixel', simulator: false, isJailbroken: true },
        app: { build_type: 'debug', app_version: '1.0.0' },
      },
      extra: [{ debugMode: true, ok: 1 }],
      device_status: 'CANARY',
    };
    expect(findDeviceStatusFields(payload).length).toBeGreaterThan(0);
    const scrubbed = scrubDeviceStatusFields(payload);
    expect(findDeviceStatusFields(scrubbed)).toEqual([]);
    expect(JSON.stringify(scrubbed)).not.toContain('CANARY');
    expect(scrubbed.outcome).toBe('SUCCEEDED');
    expect(scrubbed.contexts.os).toEqual({ name: 'Android', version: '14' });
    expect(evaluateDeviceSignal({ rooted: true }, null)).toMatchObject({
      persist: false,
      emit: false,
    });
    // Only an approved inventory could keep a field; none exists yet.
    expect(
      scrubDeviceStatusFields({ rooted: true }, new Set(['rooted'])),
    ).toEqual({ rooted: true });
  });

  it('BP-BLUEPRINT-0438-AC-001 Scanner against an empty target or with a suppressed exit stays failed', () => {
    const allowlist = {
      id: 'dast-staging',
      origins: ['https://staging.example.test'],
    };
    const good: SecurityScanResult = {
      scanner: 'zap',
      target: 'https://staging.example.test/',
      exitStatus: 0,
      exitSuppressed: false,
      reportExists: true,
      reportBytes: 2048,
      parsedFindingCount: 0,
      scannedTargets: ['https://staging.example.test'],
      reportDigest: 'sha256:r',
      artifactDigest: DIGEST,
    };
    expect(evaluateScanResult(good, allowlist).verdict).toBe('PASSED');
    const failedWith = (patch: Partial<SecurityScanResult>, reason: string) => {
      const v = evaluateScanResult({ ...good, ...patch }, allowlist);
      expect(v.verdict).toBe('FAILED');
      expect(v.reasons).toContain(reason);
    };
    failedWith({ target: '' }, 'missing_target');
    failedWith({ target: undefined }, 'missing_target');
    failedWith({ exitSuppressed: true }, 'exit_suppressed');
    failedWith({ exitStatus: null }, 'exit_status_missing');
    failedWith({ exitStatus: 2 }, 'nonzero_exit');
    failedWith({ reportBytes: 0 }, 'report_empty');
    failedWith({ parsedFindingCount: null }, 'report_unparsed');
    failedWith({ scannedTargets: [] }, 'target_not_scanned');
    failedWith(
      { target: 'https://prod.example.test' },
      'target_not_allowlisted',
    );
    expect(evaluateScanResult(good, null).verdict).toBe('FAILED');
  });

  it('BP-BLUEPRINT-0440-AC-001 Critical threat exception without owner or recovery proof blocks the exact artifact', () => {
    const scan = evaluateScanResult(
      {
        scanner: 'zap',
        target: 'https://staging.example.test',
        exitStatus: 0,
        exitSuppressed: false,
        reportExists: true,
        reportBytes: 10,
        parsedFindingCount: 0,
        scannedTargets: ['https://staging.example.test'],
        reportDigest: 'sha256:r',
        artifactDigest: DIGEST,
      },
      { id: 'a', origins: ['https://staging.example.test'] },
    );
    const exception = {
      exceptionId: 'ex-1',
      decisionId: 'T-1',
      artifactDigest: DIGEST,
      profileId: PROFILE,
      ownerRef: 'owner-1',
      ownerActive: true,
      expiresAt: new Date(NOW.getTime() + 24 * HOUR),
      recoveryProofRef: 'proof://r-1',
    };
    const input: ReleaseSecurityInput = {
      artifactDigest: DIGEST,
      profileId: PROFILE,
      decisions: [
        {
          decisionId: 'T-1',
          severity: 'CRITICAL',
          kind: 'THREAT',
          resolution: 'EXCEPTED',
        },
      ],
      exceptions: [{ ...exception, ownerRef: null }],
      controls: [{ controlId: 'C-1', mutationProofRef: 'mut://1' }],
      signals: [{ signalId: 'backup_heartbeat_age_seconds', available: true }],
      recoveryPaths: [
        { pathId: 'restore', ownerRef: 'owner-1', available: true },
      ],
      scans: [scan],
      required: {
        controlIds: ['C-1'],
        signalIds: ['backup_heartbeat_age_seconds'],
        recoveryPathIds: ['restore'],
        scanners: ['zap'],
      },
      now: NOW,
    };
    const blocked = evaluateReleaseSecurity(input);
    expect(blocked.verdict).toBe('BLOCKED');
    expect(blocked.reasons).toEqual([
      { code: 'exception_unowned', ref: 'ex-1' },
    ]);
    expect(
      evaluateReleaseSecurity({
        ...input,
        exceptions: [{ ...exception, recoveryProofRef: null }],
      }).reasons,
    ).toEqual([{ code: 'exception_recovery_proof_missing', ref: 'ex-1' }]);
    const fixed = { ...input, exceptions: [exception] };
    expect(evaluateReleaseSecurity(fixed)).toMatchObject({
      verdict: 'ELIGIBLE',
      artifactDigest: DIGEST,
      profileId: PROFILE,
    });
    // The restored exception covers only its own digest and profile.
    expect(
      evaluateReleaseSecurity({ ...fixed, artifactDigest: 'sha256:artifact-b' })
        .verdict,
    ).toBe('BLOCKED');
    expect(
      evaluateReleaseSecurity({ ...fixed, profileId: 'OTHER' }).verdict,
    ).toBe('BLOCKED');
    expect(
      evaluateReleaseSecurity({
        ...fixed,
        exceptions: [{ ...exception, ownerActive: false }],
      }).verdict,
    ).toBe('BLOCKED');
    expect(
      evaluateReleaseSecurity({
        ...fixed,
        controls: [{ controlId: 'C-1', mutationProofRef: null }],
      }).verdict,
    ).toBe('BLOCKED');
    expect(
      evaluateReleaseSecurity({
        ...fixed,
        signals: [{ signalId: 's', available: false }],
      }).verdict,
    ).toBe('BLOCKED');
    expect(evaluateReleaseSecurity({ ...fixed, scans: [] }).reasons).toEqual([
      { code: 'scan_missing', ref: 'zap' },
    ]);
    // Absent signals and an empty requirement set are never read as healthy.
    expect(evaluateReleaseSecurity({ ...fixed, signals: [] }).reasons).toEqual([
      { code: 'signal_missing', ref: 'backup_heartbeat_age_seconds' },
    ]);
    expect(
      evaluateReleaseSecurity({
        ...fixed,
        required: { ...fixed.required, controlIds: [] },
      }).reasons,
    ).toContainEqual({ code: 'requirements_missing', ref: '-' });
  });

  it('BP-INCIDENT-MANAGE-AC-001 Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently', () => {
    const base = incident({
      state: 'CORRECTION',
      version: 7,
      accountVerified: true,
    });
    expect(evaluateIncidentTransition(base, 'CLOSED', 7).allowed).toBe(true);
    for (const item of TRACKED_ITEMS) {
      for (const status of ['UNRESOLVED', 'CHANGED'] as const) {
        const one = { ...base, items: { ...resolvedItems(), [item]: status } };
        const v = evaluateIncidentTransition(one, 'CLOSED', 7);
        expect(v).toEqual({
          allowed: false,
          refusal: 'INCIDENT_NOT_CLOSABLE',
          unresolvedItems: [item],
        });
        expect(
          projectIncidentView(
            one,
            resolveNotificationDeadline({
              policy: null,
              dataClass: 'x',
              harm: 'UNCERTAIN',
              clockOriginAt: null,
            }),
            null,
            NOW,
          ),
        ).toMatchObject({ open: true, unresolvedItems: [item] });
      }
    }
    const excepted = {
      ...base,
      items: { ...resolvedItems(), exercise: 'LAWFULLY_EXCEPTED' as const },
    };
    expect(incidentClosable(excepted).unresolved).toEqual(['exercise']);
    expect(
      incidentClosable({
        ...excepted,
        itemExceptions: { exercise: 'counsel://ex-1' },
      }).closable,
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0439-AC-001 Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline', () => {
    const none = resolveNotificationDeadline({
      policy: null,
      dataClass: 'learner_personal',
      harm: 'UNCERTAIN',
      clockOriginAt: ago(HOUR),
    });
    expect(none).toEqual({
      basis: 'UNDECIDED',
      deadlineAt: null,
      routeTo: 'COMPETENT_AUTHORITY',
      recipients: [],
      reason: 'no_jurisdiction_policy',
    });
    const policy = {
      policyId: 'counsel-jx',
      policyVersion: '3',
      jurisdiction: 'XX',
      dataClasses: ['learner_personal'],
      notifyWithinMinutes: 600,
      approachingWindowMinutes: 120,
      recipients: ['authority://dpa'],
    };
    expect(
      resolveNotificationDeadline({
        policy,
        dataClass: 'learner_personal',
        harm: 'UNCERTAIN',
        clockOriginAt: ago(HOUR),
      }),
    ).toMatchObject({ basis: 'UNDECIDED', deadlineAt: null, recipients: [] });
    expect(
      resolveNotificationDeadline({
        policy,
        dataClass: 'staff_hr',
        harm: 'CONFIRMED',
        clockOriginAt: ago(HOUR),
      }).basis,
    ).toBe('UNDECIDED');
    const applied = resolveNotificationDeadline({
      policy,
      dataClass: 'learner_personal',
      harm: 'CONFIRMED',
      clockOriginAt: ago(HOUR),
    });
    expect(applied.basis).toBe('counsel-jx@3');
    expect(applied.deadlineAt).toEqual(
      new Date(ago(HOUR).getTime() + 600 * 60 * 1000),
    );
    expect(deadlineState(none, null, NOW)).toBe('UNDECIDED');
    // Advancing through assessment keeps verified facts and routes to the authority.
    const assessing = incident({
      state: 'ASSESSMENT',
      version: 4,
      accountVerified: true,
    });
    expect(
      evaluateIncidentTransition(assessing, 'NOTIFICATION_DECISION', 4).allowed,
    ).toBe(true);
    const deciding = {
      ...assessing,
      state: 'NOTIFICATION_DECISION' as IncidentState,
      version: 5,
    };
    expect(evaluateIncidentTransition(deciding, 'NOTIFIED', 5).refusal).toBe(
      'AUTHORITY_DECISION_PENDING',
    );
    expect(evaluateIncidentTransition(deciding, 'RECOVERY', 5).refusal).toBe(
      'AUTHORITY_DECISION_PENDING',
    );
    expect(nextIncidentStates(deciding)).toEqual(['ASSESSMENT']);
  });

  it('BP-BLUEPRINT-0490-AC-001 Skipping from report to notified on an unverified story is refused', () => {
    const reported = incident();
    expect(evaluateIncidentTransition(reported, 'NOTIFIED', 1)).toMatchObject({
      allowed: false,
      refusal: 'TRANSITION_NOT_ALLOWED',
    });
    expect(nextIncidentStates(reported)).toEqual(['TRIAGE']);
    // Transition matrix: exactly the declared single steps are allowed.
    const decided = incident({
      accountVerified: true,
      notificationDecision: {
        authorityRef: 'a',
        jurisdictionProfileVersion: '1',
        decision: 'NOTIFY',
        recipients: ['r'],
        contentRef: 'c',
        decidedAt: NOW,
      },
    });
    const allowed: string[] = [];
    for (const from of INCIDENT_STATES) {
      for (const to of INCIDENT_STATES) {
        if (
          evaluateIncidentTransition({ ...decided, state: from }, to, 1).allowed
        )
          allowed.push(`${from}>${to}`);
      }
    }
    expect(allowed.sort()).toEqual(
      [
        'REPORTED>TRIAGE',
        'TRIAGE>CONTAINMENT',
        'CONTAINMENT>EVIDENCE',
        'EVIDENCE>ASSESSMENT',
        'ASSESSMENT>NOTIFICATION_DECISION',
        'NOTIFICATION_DECISION>NOTIFIED',
        'NOTIFICATION_DECISION>ASSESSMENT',
        'NOTIFIED>RECOVERY',
        'NOTIFIED>ASSESSMENT',
        'RECOVERY>CORRECTION',
        'RECOVERY>ASSESSMENT',
        'CORRECTION>CLOSED',
        'CORRECTION>ASSESSMENT',
      ].sort(),
    );
    expect(
      evaluateIncidentTransition(
        incident({ state: 'ASSESSMENT' }),
        'NOTIFICATION_DECISION',
        1,
      ).refusal,
    ).toBe('ACCOUNT_UNVERIFIED');
    expect(evaluateIncidentTransition(reported, 'TRIAGE', 0).refusal).toBe(
      'STATE_CONFLICT',
    );
    expect(
      Object.values(INCIDENT_LIFECYCLE_PHASES).every((s) =>
        INCIDENT_STATES.includes(s),
      ),
    ).toBe(true);
  });

  it('BP-INCIDENT-MANAGE-AC-001 Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access', () => {
    const grant: IncidentAccessGrant = {
      grantId: 'g-1',
      incidentId: 'inc-1',
      granteeId: 'handler',
      grantedBy: 'platform-authority',
      purposes: ['VIEW_INCIDENT'],
      contentScope: null,
      expiresAt: new Date(NOW.getTime() + 8 * HOUR),
      revokedAt: null,
    };
    const handler = evaluateIncidentAccess({
      actorId: 'handler',
      incidentId: 'inc-1',
      purpose: 'VIEW_INCIDENT',
      grants: [grant],
      now: NOW,
    });
    expect(handler).toMatchObject({
      allowed: true,
      denial: null,
      audit: { outcome: 'ALLOWED', grantId: 'g-1' },
    });
    const stranger = evaluateIncidentAccess({
      actorId: 'operator-2',
      incidentId: 'inc-1',
      purpose: 'VIEW_INCIDENT',
      grants: [grant],
      now: NOW,
    });
    expect(stranger).toMatchObject({
      allowed: false,
      denial: 'NOT_FOUND',
      audit: { outcome: 'DENIED' },
    });
    expect(
      evaluateIncidentAccess({
        actorId: 'handler',
        incidentId: 'inc-1',
        purpose: 'READ_SCHOOL_CONTENT',
        resourceScope: { tenantId: 't', organizationId: 'o' },
        grants: [grant],
        now: NOW,
      }).allowed,
    ).toBe(false);
    expect(
      evaluateIncidentAccess({
        actorId: 'handler',
        incidentId: 'inc-1',
        purpose: 'VIEW_INCIDENT',
        grants: [{ ...grant, expiresAt: ago(1) }],
        now: NOW,
      }).allowed,
    ).toBe(false);
    expect(
      evaluateIncidentAccess({
        actorId: 'handler',
        incidentId: 'inc-1',
        purpose: 'VIEW_INCIDENT',
        grants: [{ ...grant, revokedAt: ago(1) }],
        now: NOW,
      }).allowed,
    ).toBe(false);
    expect(
      validateIncidentGrant({ ...grant, expiresAt: null }, NOW).reason,
    ).toBe('no_expiry');
    expect(
      validateIncidentGrant({ ...grant, grantedBy: 'handler' }, NOW).reason,
    ).toBe('self_grant');

    const policy = {
      policyId: 'p',
      policyVersion: '1',
      jurisdiction: 'XX',
      dataClasses: ['d'],
      notifyWithinMinutes: 180,
      approachingWindowMinutes: 120,
      recipients: ['r'],
    };
    const deadline = resolveNotificationDeadline({
      policy,
      dataClass: 'd',
      harm: 'CONFIRMED',
      clockOriginAt: ago(2 * HOUR),
    });
    const view = projectIncidentView(
      incident({ items: { ...resolvedItems(), scope: 'UNRESOLVED' } }),
      deadline,
      120,
      NOW,
    );
    expect(view).toEqual({
      state: 'REPORTED',
      suspectedOrConfirmed: 'SUSPECTED',
      scopeUncertain: true,
      deadlineBasis: 'p@1',
      deadlineState: 'APPROACHING',
      unresolvedItems: ['scope'],
      open: true,
    });
    expect(
      deadlineState(deadline, 120, new Date(NOW.getTime() + 2 * HOUR)),
    ).toBe('MISSED');
  });
});
