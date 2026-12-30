/**
 * PENDING REGISTRATION (ledger BM-242): the wave f operations. No registered id
 * fits them; each source clause has one new pending requirement id, on no
 * release list. Review:
 * cloud-verify-b1229-whole-j147-j148-6e92ee-report.json.
 * supervisor ruling 2026-12-23, owner confirms before main
 */
const ROWS: ReadonlyArray<
  readonly [domain: string, operation: string, binding: string]
> = [
  [
    'PROVIDER-CALLBACK-ACCOUNT',
    'integration.provider_callback_account.list',
    'GET /api/v1/provider-callback-accounts',
  ],
  [
    'PROVIDER-CALLBACK-ACCOUNT',
    'integration.provider_callback_account.draft',
    'POST /api/v1/provider-callback-accounts/drafts',
  ],
  [
    'PROVIDER-CALLBACK-ACCOUNT',
    'integration.provider_callback_account.publish',
    'POST /api/v1/provider-callback-accounts/drafts/:draftId/publication',
  ],
  [
    'OPERATION-CATALOGUE-ENTRY',
    'release.operation_catalogue_entry.list',
    'GET /api/v1/operation-catalogue-entries',
  ],
  [
    'OPERATION-CATALOGUE-ENTRY',
    'release.operation_catalogue_entry.draft',
    'POST /api/v1/operation-catalogue-entries/drafts',
  ],
  [
    'OPERATION-CATALOGUE-ENTRY',
    'release.operation_catalogue_entry.publish',
    'POST /api/v1/operation-catalogue-entries/drafts/:draftId/publication',
  ],
  [
    'PLATFORM-RETENTION-POLICY',
    'platform.webhook_retention_policy.list',
    'GET /api/v1/webhook-retention-policies',
  ],
  [
    'PLATFORM-RETENTION-POLICY',
    'platform.webhook_retention_policy.draft',
    'POST /api/v1/webhook-retention-policies/drafts',
  ],
  [
    'PLATFORM-RETENTION-POLICY',
    'platform.webhook_retention_policy.publish',
    'POST /api/v1/webhook-retention-policies/drafts/:draftId/publication',
  ],
  [
    'PLATFORM-RETENTION-POLICY',
    'platform.job_retention_policy.list',
    'GET /api/v1/job-retention-policies',
  ],
  [
    'PLATFORM-RETENTION-POLICY',
    'platform.job_retention_policy.draft',
    'POST /api/v1/job-retention-policies/drafts',
  ],
  [
    'PLATFORM-RETENTION-POLICY',
    'platform.job_retention_policy.publish',
    'POST /api/v1/job-retention-policies/drafts/:draftId/publication',
  ],
  ['EVIDENCE-HOLD', 'files.evidence_hold.list', 'GET /api/v1/evidence-holds'],
  [
    'EVIDENCE-HOLD',
    'files.evidence_hold.draft',
    'POST /api/v1/evidence-holds/drafts',
  ],
  [
    'EVIDENCE-HOLD',
    'files.evidence_hold.publish',
    'POST /api/v1/evidence-holds/drafts/:draftId/publication',
  ],
  [
    'NATIONAL-EXAM-RESULT',
    'analytics.national_exam_result.list',
    'GET /api/v1/kcse-results',
  ],
  [
    'NATIONAL-EXAM-RESULT',
    'analytics.national_exam_result.draft',
    'POST /api/v1/kcse-results/drafts',
  ],
  [
    'NATIONAL-EXAM-RESULT',
    'analytics.national_exam_result.publish',
    'POST /api/v1/kcse-results/drafts/:draftId/publication',
  ],
  [
    'LMS-ACCESS-GRANT',
    'lms.access.policy.publish',
    'POST /api/v1/lms/access/policies',
  ],
  [
    'LMS-ACCESS-GRANT',
    'lms.access.policy.read',
    'GET /api/v1/lms/access/policies/:family/current',
  ],
  [
    'LMS-ACCESS-GRANT',
    'lms.access.policy.history.read',
    'GET /api/v1/lms/access/policies/:family/versions',
  ],
  [
    'LMS-ACCESS-GRANT',
    'lms.access.policy.version.read',
    'GET /api/v1/lms/access/policies/:family/versions/:version',
  ],
  [
    'LMS-ACCESS-GRANT',
    'lms.access.guardian.decide',
    'POST /api/v1/lms/access/guardian-decisions',
  ],
  [
    'LMS-ACCESS-GRANT',
    'lms.access.guardian.history.read',
    'GET /api/v1/lms/access/guardian-decisions',
  ],
  [
    'LMS-ACCESS-GRANT',
    'lms.access.guardian.decision.read',
    'GET /api/v1/lms/access/guardian-decisions/:id',
  ],
  [
    'LMS-ACCESS-GRANT',
    'lms.access.guardian.read',
    'GET /api/v1/lms/access/guardian-access',
  ],
  [
    'LMS-ACCESS-GRANT',
    'lms.access.accommodation.decide',
    'POST /api/v1/lms/access/accommodation-decisions',
  ],
  [
    'LMS-ACCESS-GRANT',
    'lms.access.accommodation.read',
    'GET /api/v1/lms/access/students/:studentId/accommodation-decisions/current',
  ],
  [
    'LMS-ACCESS-GRANT',
    'lms.access.accommodation.history.read',
    'GET /api/v1/lms/access/students/:studentId/accommodation-decisions/versions',
  ],
  [
    'LMS-ACCESS-GRANT',
    'lms.access.accommodation.version.read',
    'GET /api/v1/lms/access/students/:studentId/accommodation-decisions/versions/:version',
  ],
  [
    'LMS-COMPLETION-EVIDENCE',
    'lms.completion.evidence.read',
    'GET /api/v1/lms/evidence/completion/current',
  ],
  [
    'LMS-COMPLETION-EVIDENCE',
    'lms.completion.evidence.history.read',
    'GET /api/v1/lms/evidence/completion/versions',
  ],
  [
    'LMS-COMPLETION-EVIDENCE',
    'lms.completion.evidence.version.read',
    'GET /api/v1/lms/evidence/completion/versions/:version',
  ],
  [
    'LMS-COMPLETION-EVIDENCE',
    'lms.completion.evidence.record',
    'POST /api/v1/lms/evidence/completion',
  ],
  [
    'LMS-DISCUSSION-POLICY',
    'lms.discussion.policy.read',
    'GET /api/v1/lms/evidence/discussion-policies/current',
  ],
  [
    'LMS-DISCUSSION-POLICY',
    'lms.discussion.policy.history.read',
    'GET /api/v1/lms/evidence/discussion-policies/versions',
  ],
  [
    'LMS-DISCUSSION-POLICY',
    'lms.discussion.policy.version.read',
    'GET /api/v1/lms/evidence/discussion-policies/versions/:version',
  ],
  [
    'LMS-DISCUSSION-POLICY',
    'lms.discussion.policy.publish',
    'POST /api/v1/lms/evidence/discussion-policies',
  ],
  [
    'LMS-MEDIA-REPRESENTATION',
    'lms.media.representation.read',
    'GET /api/v1/lms/evidence/media-representations/current',
  ],
  [
    'LMS-MEDIA-REPRESENTATION',
    'lms.media.representation.history.read',
    'GET /api/v1/lms/evidence/media-representations/versions',
  ],
  [
    'LMS-MEDIA-REPRESENTATION',
    'lms.media.representation.version.read',
    'GET /api/v1/lms/evidence/media-representations/versions/:version',
  ],
  [
    'LMS-MEDIA-REPRESENTATION',
    'lms.media.representation.record',
    'POST /api/v1/lms/evidence/media-representations',
  ],
  [
    'LMS-GOVERNANCE-RECORD',
    'lms.governance.record.read',
    'GET /api/v1/lms/governance/:family/current',
  ],
  [
    'LMS-GOVERNANCE-RECORD',
    'lms.governance.record.history.read',
    'GET /api/v1/lms/governance/:family/versions',
  ],
  [
    'LMS-GOVERNANCE-RECORD',
    'lms.governance.record.version.read',
    'GET /api/v1/lms/governance/:family/versions/:version',
  ],
  [
    'LMS-GOVERNANCE-RECORD',
    'lms.governance.record.publish',
    'POST /api/v1/lms/governance/:family/versions',
  ],
  [
    'LMS-GOVERNED-RECORD',
    'lms.governed.record.read',
    'GET /api/v1/lms/governed/:family/chains/:chainId/current',
  ],
  [
    'LMS-GOVERNED-RECORD',
    'lms.governed.record.history.read',
    'GET /api/v1/lms/governed/:family/chains/:chainId/versions',
  ],
  [
    'LMS-GOVERNED-RECORD',
    'lms.governed.record.version.read',
    'GET /api/v1/lms/governed/:family/chains/:chainId/versions/:version',
  ],
  [
    'LMS-GOVERNED-RECORD',
    'lms.governed.record.draft.read',
    'GET /api/v1/lms/governed/:family/drafts/:draftId',
  ],
  [
    'LMS-GOVERNED-RECORD',
    'lms.governed.record.publish',
    'POST /api/v1/lms/governed/:family/drafts/:draftId/publication',
  ],
  [
    'LMS-GOVERNED-RECORD',
    'lms.discussion.hold.draft',
    'POST /api/v1/lms/governed/discussion-holds/drafts',
  ],
  [
    'LMS-DISCUSSION-RETENTION',
    'lms.discussion.retention_plan.draft',
    'POST /api/v1/lms/governed/discussion-retention/drafts',
  ],
  [
    'LMS-OFFLINE-QUIZ-PROOF',
    'lms.offline.quiz.proof.draft',
    'POST /api/v1/lms/governed/offline-quiz-proofs/drafts',
  ],
  [
    'TERTIARY-CAPABILITY-GRANT',
    'tertiary.capability.list',
    'GET /api/v1/tertiary/attendance/capability-grants',
  ],
  [
    'TERTIARY-CAPABILITY-GRANT',
    'tertiary.capability.grant',
    'POST /api/v1/tertiary/attendance/capability-grants',
  ],
  [
    'TERTIARY-CAPABILITY-GRANT',
    'tertiary.capability.revoke',
    'POST /api/v1/tertiary/attendance/capability-grants/:grantId/revocation',
  ],
  [
    'TERTIARY-POLICY-RULE',
    'tertiary.policy_rule.list',
    'GET /api/v1/tertiary/attendance/policy-rules',
  ],
  [
    'TERTIARY-POLICY-RULE',
    'tertiary.policy_rule.draft',
    'POST /api/v1/tertiary/attendance/policy-rules',
  ],
  [
    'TERTIARY-POLICY-RULE',
    'tertiary.policy_rule.publish',
    'POST /api/v1/tertiary/attendance/policy-rules/:ruleId/publication',
  ],
  [
    'TERTIARY-ENGAGEMENT',
    'tertiary.engagement.compute',
    'POST /api/v1/tertiary/analytics/engagement/computations',
  ],
  [
    'TERTIARY-SESSION-PUBLICATION',
    'tertiary.attendance.session.draft',
    'POST /api/v1/tertiary/attendance/session-batches',
  ],
  [
    'TERTIARY-SESSION-PUBLICATION',
    'tertiary.attendance.session.publish',
    'POST /api/v1/tertiary/attendance/session-batches/:id/publish',
  ],
  [
    'TERTIARY-ATTENDANCE-SESSION',
    'tertiary.attendance.session.list',
    'GET /api/v1/tertiary/attendance/sessions',
  ],
  [
    'TERTIARY-ATTENDANCE-SESSION',
    'tertiary.attendance.session.correct',
    'POST /api/v1/tertiary/attendance/sessions/:id/corrections',
  ],
  [
    'TERTIARY-ATTENDANCE-SESSION',
    'tertiary.attendance.roster.read',
    'GET /api/v1/tertiary/attendance/sessions/:id/roster',
  ],
  [
    'TERTIARY-ATTENDANCE-RECORD',
    'tertiary.attendance.signal.submit',
    'POST /api/v1/tertiary/attendance/sessions/:id/signals',
  ],
  [
    'TERTIARY-ATTENDANCE-RECORD',
    'tertiary.attendance.record.commit',
    'POST /api/v1/tertiary/attendance/sessions/:id/records',
  ],
  [
    'TERTIARY-ATTENDANCE-RECORD',
    'tertiary.attendance.record.correct',
    'POST /api/v1/tertiary/attendance/records/:id/corrections',
  ],
  [
    'TERTIARY-ATTENDANCE-RECORD',
    'tertiary.attendance.remark.write',
    'PUT /api/v1/tertiary/attendance/records/:id/remark',
  ],
  [
    'TERTIARY-QR-ATTENDANCE',
    'tertiary.attendance.qr.issue',
    'POST /api/v1/tertiary/attendance/sessions/:id/qr-challenges',
  ],
  [
    'TERTIARY-QR-ATTENDANCE',
    'tertiary.attendance.qr.respond',
    'POST /api/v1/tertiary/attendance/sessions/:id/qr-responses',
  ],
  [
    'TERTIARY-NFC',
    'tertiary.attendance.nfc.batch',
    'POST /api/v1/tertiary/attendance/nfc/batches',
  ],
  [
    'TERTIARY-NFC',
    'tertiary.attendance.nfc.card.revoke',
    'POST /api/v1/tertiary/attendance/nfc/cards/:id/revocations',
  ],
  [
    'TERTIARY-BIOMETRIC',
    'tertiary.attendance.biometric.enrol',
    'POST /api/v1/tertiary/attendance/biometrics/enrolments',
  ],
  [
    'TERTIARY-BIOMETRIC',
    'tertiary.attendance.biometric.match',
    'POST /api/v1/tertiary/attendance/biometrics/matches',
  ],
];

export const WAVE_F_PENDING_REGISTRATION = ROWS.map(
  ([domain, operation, binding]) => ({
    operation,
    requirement: `BP-${domain}-001`,
    binding,
    ledger: 'BM-242',
  }),
);
