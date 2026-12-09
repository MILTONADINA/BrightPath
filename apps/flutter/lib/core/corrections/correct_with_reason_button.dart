import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../capabilities/capability_providers.dart';
import 'correct_with_reason_sheet.dart';
import 'correction_copy.dart';
import 'correction_models.dart';
import 'correction_submitter.dart';

/// "Correct with reason" entry for a committed record (FR-008).
///
/// Absent (renders nothing) unless the live capability projection admits
/// the target's correction operation; a role label never shows it. It stays
/// available for as long as the record is shown: it never expires and there
/// is no undo button beside it.
class CorrectWithReasonButton extends ConsumerWidget {
  final CorrectionTarget target;
  final ValueChanged<CorrectionOutcome>? onOutcome;

  /// Domain adapter for this one record (for example one bound to a
  /// learner); when null the per-aggregate provider answers.
  final CorrectionSubmitter? submitter;

  const CorrectWithReasonButton({
    super.key,
    required this.target,
    this.onOutcome,
    this.submitter,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final snapshot = watchCapabilitySnapshot(ref);
    final admitted = snapshot.projection.admits(
      target.operationId,
      snapshot.context,
    );
    if (!admitted) return const SizedBox.shrink();
    return OutlinedButton.icon(
      style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
      icon: const Icon(Icons.edit_note_outlined),
      label: Text(
        correctionTitle,
        semanticsLabel: '$correctionTitle: ${target.recordLabel}',
      ),
      onPressed: () async {
        // Re-check at the moment of opening: the projection may have aged.
        final now = readCapabilitySnapshotFromWidget(ref);
        final stillAdmitted = now.projection.admits(
          target.operationId,
          now.context,
        );
        final outcome = await showCorrectWithReasonSheet(
          context: context,
          target: target,
          submitter: submitter ??
              ref.read(correctionSubmitterProvider(target.aggregate)),
          admitted: stillAdmitted,
        );
        if (outcome != null) onOutcome?.call(outcome);
      },
    );
  }
}

/// [readCapabilitySnapshot] for a [WidgetRef] (reads, does not subscribe).
CapabilitySnapshot readCapabilitySnapshotFromWidget(WidgetRef ref) => (
      projection: currentCapabilityProjection(
        ref.read(capabilityProjectionProvider),
      ),
      context: capabilityContextOf(
        ref.read(capabilityPrincipalProvider),
        ref.read(capabilityClockProvider),
        ref.read(capabilityMaxAgeProvider),
      ),
    );
