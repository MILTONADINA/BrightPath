/**
 * Deciders of the wave-f catalogued tenant routes (G3.3 scope census). The check
 * each name stands for is stated, with its source lines, in
 * docs/evidence/b86-wave-f-owner-list.json (census_undecided_deciders), and
 * `node docs/evidence/b86-wave-f-decider-check.mjs` re-reads those lines.
 * Listed route by route: another route on the same controller stays undecided.
 */
export type WaveFDecider =
  | 'SchoolNamedRecordAuthority'
  | 'LmsAccessTwoPerson'
  | 'LmsAccessReadApprover'
  | 'LmsAccommodationApprover'
  | 'LmsGuardianRelationship'
  | 'LmsEvidenceNamedApprover'
  | 'LmsGovernanceNamedApprover'
  | 'LmsGovernanceReleaseAdmission'
  | 'LmsGovernedRecordApprover'
  | 'LmsGovernedRecordDrafter'
  | 'TertiaryNamedApprover'
  | 'TertiaryStoredCapability'
  | 'TertiaryAttendanceAdmission';

const ROUTES: Readonly<Record<WaveFDecider, readonly string[]>> = {
  SchoolNamedRecordAuthority: [
    'GET /api/v1/evidence-holds',
    'POST /api/v1/evidence-holds/drafts',
    'POST /api/v1/evidence-holds/drafts/:draftId/publication',
    'GET /api/v1/kcse-results',
    'POST /api/v1/kcse-results/drafts',
    'POST /api/v1/kcse-results/drafts/:draftId/publication',
  ],
  LmsAccessTwoPerson: [
    'POST /api/v1/lms/access/policies',
    'POST /api/v1/lms/access/guardian-decisions',
    'POST /api/v1/lms/access/accommodation-decisions',
  ],
  LmsAccessReadApprover: [
    'GET /api/v1/lms/access/policies/:family/current',
    'GET /api/v1/lms/access/policies/:family/versions',
    'GET /api/v1/lms/access/policies/:family/versions/:version',
    'GET /api/v1/lms/access/guardian-decisions',
    'GET /api/v1/lms/access/guardian-decisions/:id',
    'GET /api/v1/lms/access/students/:studentId/accommodation-decisions/versions',
    'GET /api/v1/lms/access/students/:studentId/accommodation-decisions/versions/:version',
  ],
  LmsAccommodationApprover: [
    'GET /api/v1/lms/access/students/:studentId/accommodation-decisions/current',
  ],
  LmsGuardianRelationship: ['GET /api/v1/lms/access/guardian-access'],
  LmsEvidenceNamedApprover: [
    'POST /api/v1/lms/evidence/completion',
    'POST /api/v1/lms/evidence/discussion-policies',
    'POST /api/v1/lms/evidence/media-representations',
    'GET /api/v1/lms/evidence/completion/current',
    'GET /api/v1/lms/evidence/completion/versions',
    'GET /api/v1/lms/evidence/completion/versions/:version',
    'GET /api/v1/lms/evidence/discussion-policies/current',
    'GET /api/v1/lms/evidence/discussion-policies/versions',
    'GET /api/v1/lms/evidence/discussion-policies/versions/:version',
    'GET /api/v1/lms/evidence/media-representations/current',
    'GET /api/v1/lms/evidence/media-representations/versions',
    'GET /api/v1/lms/evidence/media-representations/versions/:version',
  ],
  LmsGovernanceNamedApprover: ['POST /api/v1/lms/governance/:family/versions'],
  LmsGovernanceReleaseAdmission: [
    'GET /api/v1/lms/governance/:family/current',
    'GET /api/v1/lms/governance/:family/versions',
    'GET /api/v1/lms/governance/:family/versions/:version',
  ],
  LmsGovernedRecordApprover: [
    'GET /api/v1/lms/governed/:family/chains/:chainId/current',
    'GET /api/v1/lms/governed/:family/chains/:chainId/versions',
    'GET /api/v1/lms/governed/:family/chains/:chainId/versions/:version',
    'GET /api/v1/lms/governed/:family/drafts/:draftId',
    'POST /api/v1/lms/governed/:family/drafts/:draftId/publication',
  ],
  LmsGovernedRecordDrafter: [
    'POST /api/v1/lms/governed/discussion-holds/drafts',
    'POST /api/v1/lms/governed/discussion-retention/drafts',
    'POST /api/v1/lms/governed/offline-quiz-proofs/drafts',
  ],
  TertiaryNamedApprover: [
    'GET /api/v1/tertiary/attendance/capability-grants',
    'POST /api/v1/tertiary/attendance/capability-grants',
    'POST /api/v1/tertiary/attendance/capability-grants/:grantId/revocation',
    'GET /api/v1/tertiary/attendance/policy-rules',
    'POST /api/v1/tertiary/attendance/policy-rules',
    'POST /api/v1/tertiary/attendance/policy-rules/:ruleId/publication',
  ],
  TertiaryStoredCapability: [
    'POST /api/v1/tertiary/analytics/engagement/computations',
  ],
  TertiaryAttendanceAdmission: [
    'POST /api/v1/tertiary/attendance/session-batches',
    'POST /api/v1/tertiary/attendance/session-batches/:id/publish',
    'GET /api/v1/tertiary/attendance/sessions',
    'POST /api/v1/tertiary/attendance/sessions/:id/corrections',
    'GET /api/v1/tertiary/attendance/sessions/:id/roster',
    'POST /api/v1/tertiary/attendance/sessions/:id/signals',
    'POST /api/v1/tertiary/attendance/sessions/:id/records',
    'POST /api/v1/tertiary/attendance/records/:id/corrections',
    'PUT /api/v1/tertiary/attendance/records/:id/remark',
    'POST /api/v1/tertiary/attendance/sessions/:id/qr-challenges',
    'POST /api/v1/tertiary/attendance/sessions/:id/qr-responses',
    'POST /api/v1/tertiary/attendance/nfc/batches',
    'POST /api/v1/tertiary/attendance/nfc/cards/:id/revocations',
    'POST /api/v1/tertiary/attendance/biometrics/enrolments',
    'POST /api/v1/tertiary/attendance/biometrics/matches',
  ],
};

export function waveFDeciderOf(binding: string): WaveFDecider | undefined {
  return (Object.keys(ROUTES) as WaveFDecider[]).find((name) =>
    ROUTES[name].includes(binding),
  );
}
