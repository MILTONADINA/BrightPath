/**
 * Feature 96 roster batch — externalised strings (English only in
 * FIRST_SCHOOL_PORTAL_V1). Keys resolve through i18next namespace `pages`
 * under `rosterBatch.*`; until translations are added the English default
 * below is used. Placeholders use `{name}` and are filled here, so the copy
 * renders identically whether or not i18next is initialised.
 */
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

export const ROSTER_BATCH_STRINGS = {
  title: 'Enter your existing roster',
  subtitle:
    'Type or paste learners already on your school records. Each learner gets their own outcome; nothing is uploaded.',
  learnerOnlyNotice:
    'This step creates learner records only. Learners are placed in a class separately, through enrolment.',
  stepEnter: 'Enter rows',
  stepValidate: 'Validate',
  stepCommit: 'Commit',
  stepReview: 'Review outcomes',
  periodLabel: 'Academic period',
  periodRequired: 'Choose the academic period first.',
  optionsTruncated: 'Some choices are not shown. Please contact support.',
  pasteLabel: 'Paste rows',
  pasteHelp:
    'One learner per line: learner number, first name, last name, status. A class column from a spreadsheet may sit before the status; it is not saved. Separate columns with a tab or comma.',
  pasteAction: 'Add pasted rows',
  addRow: 'Add a row',
  removeRow: 'Remove row {row}',
  clearRows: 'Clear all rows',
  colRow: 'Row',
  colLearnerNumber: 'Learner number',
  colFirstName: 'First name',
  colLastName: 'Last name',
  colCohort: 'Class',
  colStatus: 'Status',
  colOutcome: 'Outcome',
  colReason: 'Reason',
  colActions: 'Actions',
  statusEnrolled: 'Enrolled',
  rowCount: '{count} of {max} rows',
  tooManyRows: 'A batch holds at most {max} learners.',
  removeExtraRows: 'Remove {extra} rows or split the roster.',
  validate: 'Validate',
  validating: 'Checking rows…',
  commit: 'Commit',
  committing: 'Saving learners…',
  resume: 'Resume',
  cancelBatch: 'Stop remaining learners',
  cancelConfirmTitle: 'Stop the remaining learners?',
  cancelConfirmBody: 'Learners already saved stay saved. Learners not yet processed will not be saved.',
  cancelConfirm: 'Stop',
  keepGoing: 'Keep going',
  startNew: 'Start a new batch',
  emptyTitle: 'No batch yet',
  emptyBody: 'Add rows above, then validate them. Nothing is saved until you commit.',
  localFindingsTitle: 'Fix these rows before validating',
  moreFindings: 'and {count} more',
  findingRequired: 'Row {row}: {field} is required.',
  findingLearnerNumber: 'Row {row}: the learner number may contain letters, digits and / . _ - only.',
  findingTooLong: 'Row {row}: {field} is longer than {max} characters.',
  findingCohort: 'Row {row}: the class “{value}” was not found for this period.',
  findingCohortGrade: 'Row {row}: the class has no grade level, so it cannot take enrolments.',
  findingCohortNotSaved:
    'Row {row}: the class is not saved in this step. It creates the learner record only; place the learner in a class through enrolment.',
  findingStatus: 'Row {row}: only “Enrolled” can be used as the status.',
  findingColumns: 'Line {row}: expected 4 or 5 columns, found {found}. Extra data is not accepted.',
  findingDuplicateLocal: 'Row {row}: learner number {value} is already in row {first}. Only the first will be processed.',
  validatedTitle: 'Validation finished. Nothing has been saved yet.',
  validatedBody: '{ready} ready to save, {attention} need attention.',
  processing: 'Processed {done} of {total} learners',
  pausedTitle: 'Saving paused',
  pausedBody: 'Some learners are not processed yet. Select Resume to continue from where it stopped.',
  unknownTitle: 'Commit status unknown - reload',
  unknownBody: 'The connection dropped before the answer arrived. Resume checks what was saved and continues; no learner is saved twice.',
  resumeOfferTitle: 'You have an unfinished batch',
  resumeOfferBody: '{done} of {total} learners were processed before the page was reloaded.',
  successTitle: 'All {total} learners were saved.',
  failuresTitle: '{saved} saved, {attention} need attention',
  failuresBody: '{attention} learners were not saved. Fix them and add them again;',
  savedSafeBody: 'the other {saved} are safe.',
  cancelledTitle: 'Batch stopped',
  cancelledBody: '{saved} learners were saved before you stopped. They stay saved.',
  offline: 'You are offline - nothing was saved',
  offlineBody: 'This screen works online only. Rows you typed are kept in this tab until you close it.',
  deniedTitle: 'You do not have access to roster batches',
  deniedBody: 'Ask your school administrator. Only school administrators can enter an existing roster.',
  errorTitle: 'Something went wrong',
  errorCode: 'Error code: {code}',
  noSchool: 'Choose a school before entering a roster.',
  outcomeCommitted: 'Committed',
  outcomeRejected: 'Rejected',
  outcomeConflicted: 'Conflicted',
  outcomeIndeterminate: 'Needs confirmation',
  outcomeSkipped: 'Skipped duplicate',
  outcomePending: 'Waiting',
  outcomeReady: 'Ready',
  supersededPrefix: 'Updated: {outcome}',
  retry: 'Fix and add again',
  retryAria: 'Fix and add learner {number} again',
  retryAdded: 'Learner {number} was added to a new draft row.',
  supersede: 'Correct or appeal',
  supersedeAria: 'Correct or appeal the outcome for learner {number}',
  supersedeTitle: 'Correct or appeal this outcome',
  supersedeBody: 'The original outcome stays visible. Your correction is added after it and recorded with your name.',
  supersedeWithdrawWarning: 'Withdrawing ends this learner’s membership from today. Their history is kept. To place them correctly, add them again.',
  supersedeKind: 'Type',
  supersedeReason: 'Reason',
  supersedeOutcome: 'New outcome',
  supersedeSubmit: 'Add correction',
  supersedeDone: 'Correction added for learner {number}.',
  kindCorrection: 'Correction',
  kindException: 'Exception',
  kindAppeal: 'Appeal',
  reasonWrongLearner: 'Wrong learner',
  reasonWrongTarget: 'Wrong class or period',
  reasonDataEntry: 'Data entry error',
  reasonPolicyException: 'Policy exception',
  reasonAppealDecision: 'Appeal decision',
  supersedingWithdrawn: 'Enrolment withdrawn',
  supersedingResubmission: 'Needs to be added again',
  supersedingUpheld: 'Original outcome upheld',
  validateRetrySafe: 'The connection dropped before the answer arrived. Validating the same rows again is safe; they reuse the same batch.',
  close: 'Close',
  rowsPerPage: 'Learners per page',
  tableLabel: 'Learner outcomes',
  gridLabel: 'Roster rows',
} as const;

export type RosterBatchStringKey = keyof typeof ROSTER_BATCH_STRINGS;
export type RosterBatchVars = Record<string, string | number>;

/** i18next count selects each phrase independently, including zero as plural in English. */
const COUNT_VARIABLES = {
  rowCount: 'max', tooManyRows: 'max', removeExtraRows: 'extra', findingTooLong: 'max',
  validatedBody: 'attention', processing: 'total', resumeOfferBody: 'total',
  successTitle: 'total', failuresTitle: 'attention', failuresBody: 'attention',
  savedSafeBody: 'saved', cancelledBody: 'saved',
} as const;

const SINGULAR_STRINGS: Partial<Record<RosterBatchStringKey, string>> = {
  rowCount: '{count} of {max} row',
  tooManyRows: 'A batch holds at most {max} learner.',
  removeExtraRows: 'Remove {extra} row or split the roster.',
  findingTooLong: 'Row {row}: {field} is longer than {max} character.',
  validatedBody: '{ready} ready to save, {attention} needs attention.',
  processing: 'Processed {done} of {total} learner',
  resumeOfferBody: '{done} of {total} learner was processed before the page was reloaded.',
  successTitle: '{total} learner was saved.',
  failuresTitle: '{saved} saved, {attention} needs attention',
  failuresBody: '{attention} learner was not saved. Fix them and add them again;',
  savedSafeBody: 'the other {saved} is safe.',
  cancelledBody: '{saved} learner was saved before you stopped. They stay saved.',
};

function pluralOptions(key: RosterBatchStringKey, vars?: RosterBatchVars) {
  const variable = COUNT_VARIABLES[key as keyof typeof COUNT_VARIABLES];
  const count = variable ? vars?.[variable] : undefined;
  const singular = SINGULAR_STRINGS[key];
  const plural = ROSTER_BATCH_STRINGS[key];
  return {
    ...(typeof count === 'number' ? { count } : {}),
    defaultValue: count === 1 && singular ? singular : plural,
    defaultValue_one: singular,
    defaultValue_other: plural,
  };
}

/** English formatter for non-hook callers; shares the hook's plural defaults. */
export function formatRosterBatchString(key: RosterBatchStringKey, vars?: RosterBatchVars, locale = 'en') {
  return fillRosterBatchTemplate(pluralOptions(key, vars).defaultValue, vars, locale);
}

/** Fill `{name}` placeholders; numbers are formatted for the locale. */
export function fillRosterBatchTemplate(template: string, vars?: RosterBatchVars, locale = 'en'): string {
  if (!vars) return template;
  const numbers = new Intl.NumberFormat(locale);
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => {
    if (!(name in vars)) return whole;
    const value = vars[name];
    return typeof value === 'number' ? numbers.format(value) : value;
  });
}

/** Translate a roster-batch key, falling back to the English default. */
export function useRosterBatchStrings() {
  const { t, i18n } = useTranslation('pages');
  const locale = i18n?.language || 'en';
  return useCallback(
    (key: RosterBatchStringKey, vars?: RosterBatchVars): string => {
      const translated = t(`rosterBatch.${key}`, pluralOptions(key, vars));
      const template = typeof translated === 'string' && translated.length > 0 ? translated : pluralOptions(key, vars).defaultValue;
      return fillRosterBatchTemplate(template, vars, locale);
    },
    [locale, t],
  );
}

export type RosterBatchT = ReturnType<typeof useRosterBatchStrings>;

/** Plain-language reason per registered item code (never internal ids). */
export const ROSTER_BATCH_REASON_STRINGS: Record<string, string> = {
  'ENROLMENT.BATCH.CAPACITY_CHANGED': 'The class became full before this learner was saved.',
  'ENROLMENT.BATCH.DUPLICATE_LEARNER_NUMBER': 'This learner number appears earlier in the batch; only the first is saved.',
  'ENROLMENT.BATCH.ITEM_REJECTED': 'This learner could not be saved.',
  'ENROLMENT.BATCH.LEARNER_CONFLICT': 'A learner with this number exists but their record status does not allow enrolment.',
  'ENROLMENT.BATCH.ENROLMENT_EXISTS': 'This learner is already enrolled for this period.',
  'ENROLMENT.BATCH.ENROLMENT_WITHDRAWN': 'This learner has a withdrawn enrolment for this period.',
  'ENROLMENT.BATCH.FIELDS_REQUIRED':
    'This learner number is not on your school records yet. Adding a new learner needs details this screen does not collect yet.',
  'ENROLMENT.BATCH.TARGET_INVALID': 'The class or grade level is not valid for this period.',
  'ENROLMENT.BATCH.OUTCOME_UNKNOWN': 'We could not confirm whether this learner was saved. Check the learner record before adding again.',
  'ENROLMENT.BATCH.CONTENTION': 'Another change happened at the same time. Nothing was saved for this learner.',
};

export function rosterBatchReason(code: string | null | undefined): string {
  if (!code) return '';
  return ROSTER_BATCH_REASON_STRINGS[code] ?? ROSTER_BATCH_REASON_STRINGS['ENROLMENT.BATCH.ITEM_REJECTED'];
}

/** Reason text through i18next (`pages:rosterBatch.reasons.<CODE>`), English default. */
export function useRosterBatchReason() {
  const { t } = useTranslation('pages');
  return useCallback(
    (code: string | null | undefined): string => {
      if (!code) return '';
      const fallback = rosterBatchReason(code);
      const translated = t(`rosterBatch.reasons.${code.replace(/\./g, '_')}`, { defaultValue: fallback });
      return typeof translated === 'string' && translated.length > 0 ? translated : fallback;
    },
    [t],
  );
}
