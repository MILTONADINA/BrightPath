import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'conduct_draft_store.dart';
import 'conduct_report_draft_types.dart';

/// The server's acknowledgement of one conduct report intake.
class ConductIntakeAck {
  const ConductIntakeAck({required this.intakeId, required this.intentId});

  final String intakeId;
  final String intentId;
}

/// Allegation intake transport (FR-009/FR-018). Only a generated operation of
/// the native mobile API projection may implement this; the app never writes
/// its own HTTP wrapper for conduct intake.
abstract interface class ConductIntakeGateway {
  /// Sends one report under its persisted [intentId]; a replay of the same
  /// intent must return the same intake. Throws when nothing was acknowledged.
  Future<ConductIntakeAck> submitIntake({
    required String intentId,
    required Map<String, dynamic> report,
  });
}

/// Deny by default: null until the generated mobile projection
/// (packages/dart-sdk/mobile) exposes the allegation intake operation. While
/// null, "Send" stays disabled and no request is ever made.
final conductIntakeGatewayProvider =
    Provider<ConductIntakeGateway?>((ref) => null);

enum ConductSubmitOutcome { unavailable, unreadable, notSent, received }

class ConductSubmitResult {
  const ConductSubmitResult(this.outcome, [this.intakeId]);

  final ConductSubmitOutcome outcome;

  /// Present only for [ConductSubmitOutcome.received].
  final String? intakeId;

  /// The only path to the "Received" status: a server acknowledgement.
  ConductReportStatus get status => switch (outcome) {
        ConductSubmitOutcome.received => ConductReportStatus.received,
        ConductSubmitOutcome.unavailable => ConductReportStatus.savedOnDevice,
        ConductSubmitOutcome.unreadable ||
        ConductSubmitOutcome.notSent =>
          ConductReportStatus.notSent,
      };
}

/// Sends a saved draft and reports the outcome truthfully. There is no
/// background retry: an unsent draft stays on the device, says so, and is
/// sent again only when the reporter taps "Send", under the same intent.
class ConductDraftSubmitter {
  ConductDraftSubmitter({
    required ConductDraftStore store,
    ConductIntakeGateway? gateway,
  })  : _store = store,
        _gateway = gateway;

  final ConductDraftStore _store;
  final ConductIntakeGateway? _gateway;

  bool get available => _gateway != null;

  Future<ConductSubmitResult> submit(
    DraftPartition partition,
    String draftId,
  ) async {
    final gateway = _gateway;
    if (gateway == null) {
      return const ConductSubmitResult(ConductSubmitOutcome.unavailable);
    }
    final opened = await _store.openForSubmission(partition, draftId);
    final report = decodeConductDraft(opened?.plaintext);
    if (opened == null || report == null) {
      return const ConductSubmitResult(ConductSubmitOutcome.unreadable);
    }
    final ConductIntakeAck ack;
    try {
      ack = await gateway.submitIntake(
        intentId: opened.intentId,
        report: report,
      );
    } catch (e) {
      debugPrint('[Conduct] Intake not acknowledged: ${e.runtimeType}');
      return const ConductSubmitResult(ConductSubmitOutcome.notSent);
    }
    if (ack.intentId != opened.intentId || ack.intakeId.isEmpty) {
      return const ConductSubmitResult(ConductSubmitOutcome.notSent);
    }
    try {
      // Acknowledged: the protected copy leaves the device. If removal fails,
      // a later send replays the same intent and gets the same intake.
      await _store.discardDraft(partition, draftId);
    } catch (e) {
      debugPrint('[Conduct] Acknowledged draft not removed: ${e.runtimeType}');
    }
    return ConductSubmitResult(ConductSubmitOutcome.received, ack.intakeId);
  }
}

final conductDraftSubmitterProvider = Provider<ConductDraftSubmitter>(
  (ref) => ConductDraftSubmitter(
    store: ref.watch(conductDraftStoreProvider),
    gateway: ref.watch(conductIntakeGatewayProvider),
  ),
);

/// Saves the sealed form as one durable draft and maps the outcome to a
/// truthful status: a storage failure says nothing was saved.
Future<ConductReportStatus> saveConductReportDraft(
  ConductDraftStore store, {
  required DraftPartition partition,
  required String draftId,
  required String intentId,
  required Map<String, String> fields,
  required bool immediateDanger,
}) async {
  try {
    final result = await store.saveDraft(
      partition: partition,
      draftId: draftId,
      intentId: intentId,
      narrative: encodeConductDraft({
        ...fields,
        if (immediateDanger) 'immediate_danger': 'true',
      }),
      immediateDanger: immediateDanger,
    );
    return result.outcome == DraftSaveOutcome.quotaExceeded
        ? ConductReportStatus.quotaFull
        : ConductReportStatus.savedOnDevice;
  } catch (e) {
    debugPrint('[Conduct] Draft not saved: ${e.runtimeType}');
    return ConductReportStatus.saveFailed;
  }
}

/// Sends one saved draft; any failure leaves it "Saved on this device - not
/// sent". Only an acknowledged intake yields [ConductReportStatus.received].
Future<ConductReportStatus> sendConductReportDraft(
  ConductDraftSubmitter submitter,
  DraftPartition partition,
  String draftId,
) async {
  try {
    return (await submitter.submit(partition, draftId)).status;
  } catch (e) {
    debugPrint('[Conduct] Draft not sent: ${e.runtimeType}');
    return ConductReportStatus.notSent;
  }
}

/// "Send" is always present. It stays disabled (deny by default) until the
/// generated mobile API projection fills the intake gateway; then it is
/// enabled only for a draft saved on this device and not yet received.
class ConductSendAction extends StatelessWidget {
  const ConductSendAction({
    super.key,
    required this.available,
    required this.onSend,
  });

  final VoidCallback? onSend;
  final bool available;

  @override
  Widget build(BuildContext context) => Column(
        children: [
          OutlinedButton(
            key: const Key('conduct-send'),
            style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
            onPressed: available ? onSend : null,
            child: Text(
              available ? 'Send report' : 'Send - not available in the app yet',
            ),
          ),
          if (!available)
            const Text('Sending reports from the app is not switched on yet. '
                'Tell a senior staff member in person or by phone.'),
        ],
      );
}
