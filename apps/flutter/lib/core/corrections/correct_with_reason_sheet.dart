import 'package:material_ui/material_ui.dart';
import 'package:uuid/uuid.dart';

import 'correct_with_reason_fields.dart';
import 'correction_copy.dart';
import 'correction_draft.dart';
import 'correction_models.dart';
import 'correction_submitter.dart';

/// Opens the Material 3 "Correct with reason" sheet (FR-008) and resolves to
/// the final outcome, or null if dismissed without one.
///
/// It opens only when [admitted] is true (the caller derives it from the
/// capability projection for [CorrectionTarget.operationId]); otherwise it
/// returns null without showing anything. There is no undo after commit.
Future<CorrectionOutcome?> showCorrectWithReasonSheet({
  required BuildContext context,
  required CorrectionTarget target,
  required CorrectionSubmitter submitter,
  required bool admitted,
  String Function()? newIntentId,
}) async {
  if (!admitted || target.operationId == null) return null;
  return showModalBottomSheet<CorrectionOutcome>(
    context: context,
    isScrollControlled: true,
    // Only Close ends the sheet, and never while a request is in flight, so
    // a committed or indeterminate outcome is never dismissed unseen.
    isDismissible: false,
    enableDrag: false,
    useSafeArea: true,
    builder: (_) => CorrectWithReasonSheet(
      target: target,
      submitter: submitter,
      newIntentId: newIntentId ?? const Uuid().v4,
    ),
  );
}

class CorrectWithReasonSheet extends StatefulWidget {
  final CorrectionTarget target;
  final CorrectionSubmitter submitter;
  final String Function() newIntentId;

  const CorrectWithReasonSheet({
    super.key,
    required this.target,
    required this.submitter,
    required this.newIntentId,
  });

  @override
  State<CorrectWithReasonSheet> createState() => _CorrectWithReasonSheetState();
}

class _CorrectWithReasonSheetState extends State<CorrectWithReasonSheet> {
  late final CorrectionDraft _draft = CorrectionDraft(
    target: widget.target,
    newIntentId: widget.newIntentId,
  );
  bool _showErrors = false;

  Future<void> _submit() async {
    setState(() => _showErrors = true);
    final request = _draft.begin();
    if (request == null) return;
    setState(() {});
    CorrectionOutcome result;
    try {
      result = await widget.submitter.submit(request);
    } catch (_) {
      // The request may have left the device: never offer a repeat.
      result = const CorrectionOutcome(CorrectionOutcomeKind.indeterminate);
    }
    if (!mounted) return;
    setState(() => _draft.settle(result));
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final editing = _draft.phase == CorrectionPhase.editing;
    final settled = _draft.phase == CorrectionPhase.settled;
    final outcome = _draft.outcome;
    final errors = _showErrors ? _draft.errors : const <CorrectionDraftError>[];
    return PopScope(
      canPop: _draft.phase != CorrectionPhase.submitting,
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          24,
          24,
          24,
          24 + MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Semantics(
                header: true,
                child: Text(correctionTitle, style: theme.textTheme.titleLarge),
              ),
              const SizedBox(height: 8),
              Text(correctionExplainer, style: theme.textTheme.bodyMedium),
              const SizedBox(height: 16),
              CorrectionPriorVersion(target: widget.target),
              const SizedBox(height: 16),
              CorrectionValueInput(
                target: widget.target,
                value: _draft.correctedValue,
                enabled: editing,
                onChanged: (v) => setState(() => _draft.correctedValue = v),
              ),
              const SizedBox(height: 16),
              TextFormField(
                enabled: editing,
                minLines: 2,
                maxLines: 5,
                onChanged: (v) => setState(() => _draft.reason = v),
                decoration: const InputDecoration(
                  labelText: correctionReasonLabel,
                  helperText: correctionReasonHelper,
                  border: OutlineInputBorder(),
                ),
              ),
              for (final e in errors)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Text(
                    correctionErrorText(e),
                    style: theme.textTheme.bodyMedium,
                  ),
                ),
              if (outcome != null)
                Padding(
                  padding: const EdgeInsets.only(top: 16),
                  child: Semantics(
                    container: true,
                    liveRegion: true,
                    child: Text(
                      correctionOutcomeText(outcome),
                      style: theme.textTheme.titleSmall,
                    ),
                  ),
                ),
              const SizedBox(height: 24),
              if (!settled)
                FilledButton(
                  style:
                      FilledButton.styleFrom(minimumSize: const Size(48, 48)),
                  onPressed: editing ? _submit : null,
                  child: Text(
                    editing ? correctionSubmitLabel : 'Sending, not yet saved',
                  ),
                ),
              const SizedBox(height: 8),
              TextButton(
                style: TextButton.styleFrom(minimumSize: const Size(48, 48)),
                onPressed: _draft.phase == CorrectionPhase.submitting
                    ? null
                    : () => Navigator.of(context).pop(settled ? outcome : null),
                child: Text(
                  settled ? correctionCloseLabel : correctionCancelLabel,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
