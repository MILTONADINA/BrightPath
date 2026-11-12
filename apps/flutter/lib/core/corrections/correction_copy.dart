import 'correction_draft.dart';
import 'correction_models.dart';

/// Copy for the "Correct with reason" sheet (feature 41 UX content). Text
/// carries every state; "Saved" appears only for a server-committed version.

const correctionTitle = 'Correct with reason';

const correctionExplainer =
    'This adds a new version. The saved version stays in the history. '
    'After you submit, it cannot be undone; a later change needs another '
    'correction.';

const correctionReasonLabel = 'Reason for the correction';
const correctionReasonHelper =
    'Required. It is kept with the correction in the record history.';
const correctionValueLabel = 'Corrected value';
const correctionSubmitLabel = 'Submit correction';
const correctionCancelLabel = 'Cancel';
const correctionCloseLabel = 'Close';

String correctionPriorText(int version, String priorLabel) =>
    'Saved version $version: $priorLabel';

String correctionErrorText(CorrectionDraftError error) {
  switch (error) {
    case CorrectionDraftError.valueRequired:
      return 'Choose or enter the corrected value.';
    case CorrectionDraftError.valueUnchanged:
      return 'The corrected value is the same as the saved one.';
    case CorrectionDraftError.reasonRequired:
      return 'Enter a reason for the correction.';
  }
}

String correctionOutcomeText(CorrectionOutcome outcome) {
  switch (outcome.kind) {
    case CorrectionOutcomeKind.committed:
      final v = outcome.newVersion;
      return v == null
          ? 'Saved. The earlier version stays in the history.'
          : 'Saved as version $v. The earlier version stays in the history.';
    case CorrectionOutcomeKind.conflict:
      return 'Someone else changed this. Review both versions.';
    case CorrectionOutcomeKind.rejected:
      return 'The correction was not accepted. Nothing was changed. Check '
          'the value and reason, then try again.';
    case CorrectionOutcomeKind.disabled:
      return "This is not available in your school's release.";
    case CorrectionOutcomeKind.revoked:
      return 'You no longer have access to this. Nothing was changed.';
    case CorrectionOutcomeKind.unauthenticated:
      return 'Sign in again to continue. Nothing was changed.';
    case CorrectionOutcomeKind.updateRequired:
      return 'Update the app to continue. Nothing was changed.';
    case CorrectionOutcomeKind.providerDegraded:
      return 'Waiting for the provider. We will update this when it answers.';
    case CorrectionOutcomeKind.indeterminate:
      return 'We are checking whether this went through. Do not send it '
          'again.';
    case CorrectionOutcomeKind.notSent:
      return 'Could not send. Nothing was changed. Try again when you are '
          'connected.';
  }
}
