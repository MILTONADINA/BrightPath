/**
 * For specs that exercise a profile or release business rule: the authority
 * preconditions of an operator write already hold (feature 30 FR-061, FR-063).
 * The preconditions themselves are proven by the authority-source specs.
 */
import type { CohortProfilesStepUpPort } from '../cohort-profiles-capability.port';
import type { OperatorDrafterSource } from '../operator-draft.helper';
import type { CohortProfilesCheckClaimsDto } from '../dto/cohort-profiles-claims.dto';
import type {
  CohortProfilesLocaleAdmissionDto,
  CohortProfilesRecordBudgetDto,
} from '../dto/cohort-profiles-evidence.dto';
import type {
  CohortProfilesAdmitManifestDto,
  CohortProfilesDraftManifestDto,
  CohortProfilesTransitionDto,
} from '../dto/cohort-profiles-release.dto';
import type { CohortProfilesApproveSignalInventoryDto } from '../dto/cohort-profiles-signals.dto';

export const INTENT = '44444444-4444-4444-8444-444444444444';

export const claimsCheck: CohortProfilesCheckClaimsDto = {
  profile_key: 'first-school',
  blocks: [{ surface: 'marketing', text: 'Built for schools.' }],
};
export const budgetRecord: CohortProfilesRecordBudgetDto = {
  intent_id: INTENT,
  profile_key: 'first-school',
  metric: 'startup',
  value: '1500',
  unit: 'milliseconds',
  owner: 'platform-operations',
  evidence_ref: 'perf/startup',
};
export const localeEvidence: CohortProfilesLocaleAdmissionDto = {
  intent_id: INTENT,
  surface: 'web',
  script: 'Latn',
  direction: 'ltr',
  translation_key_version: 'tk-1',
  untranslated_critical_keys: [],
  journeys: [],
};
export const signalInventory: CohortProfilesApproveSignalInventoryDto = {
  intent_id: INTENT,
  inventory_type: 'OPERATIONS',
  journey: 'login',
  signal_name: 'login_outcome',
  unit: 'milliseconds',
  outcome_values: ['requested', 'succeeded', 'failed'],
  fields: [{ name: 'age_seconds', transform: 'NUMBER' }],
  labels: [],
  retention_class: 'ops-short',
  retention_days: 30,
  alert_owner: 'platform-operations',
  runbook_ref: 'runbooks/login',
  missing_signal_after_seconds: 900,
};
export const manifestDraft: CohortProfilesDraftManifestDto = {
  intent_id: INTENT,
  manifest: '{}',
};
export const manifestAdmission: CohortProfilesAdmitManifestDto = {
  ...manifestDraft,
  signatures: [],
};
export const manifestTransition = (
  target_state: CohortProfilesTransitionDto['target_state'],
): CohortProfilesTransitionDto => ({
  intent_id: INTENT,
  target_state,
  expected_state: 'ADMITTED',
  signatures: [],
});

export const steppedUp: CohortProfilesStepUpPort = {
  hasFreshElevation: () => Promise.resolve(true),
};

export const draftedByAnother: OperatorDrafterSource = {
  drafterFor: () => Promise.resolve('another-operator'),
};
