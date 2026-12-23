import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:uuid/uuid.dart';

import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_replay_actions.dart';
import '../../../l10n/sync/sync_l10n.dart';
import '../data/transport_capture_service.dart';
import '../data/transport_copy.dart';
import '../data/transport_custody_payloads.dart';
import '../models/transport_manifest.dart';
import '../providers/transport_providers.dart';
import '../widgets/transport_learner_tile.dart';
import '../widgets/transport_manual_procedure_panel.dart';
import 'transport_alight_sheet.dart';

/// Driver/attendant trip manifest with Board and Alight (US-38.4, US-38.5,
/// FR-006, FR-008). Route: /transport/trips/:tripId.
///
/// The headcount prompt is always on screen; a queued or unconfirmed capture
/// is never shown as a custody change; during an outage the manual procedure
/// replaces every custody state except an open uncertain handover.
class TransportCustodyScreen extends ConsumerWidget {
  final String tripId;

  const TransportCustodyScreen({super.key, required this.tripId});

  static const _uuid = Uuid();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final online = ref.watch(isOnlineProvider);
    final queued = ref
        .watch(transportQueuedCapturesProvider)
        .where((data) => data['trip_id'] == tripId)
        .toList();
    final manifest = ref.watch(transportManifestProvider(tripId));
    return Scaffold(
      appBar: AppBar(
        title: const Text('Trip manifest'),
        actions: [
          IconButton(
            tooltip: 'Report incident',
            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
            icon: const Icon(Icons.report_gmailerrorred_outlined),
            onPressed: () => context.push('/transport/trips/$tripId/incident'),
          ),
          const TransportManualProcedureAction(),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(transportManifestProvider(tripId).future),
        child: ListView(
          padding: const EdgeInsets.all(12),
          children: [
            if (!online || queued.isNotEmpty)
              _OfflineBanner(online: online, queuedCount: queued.length),
            ...manifest.when<List<Widget>>(
              loading: () => const [
                LinearProgressIndicator(semanticsLabel: 'Loading manifest'),
                TransportHeadcountBanner(
                  prompt: TransportCopy.headcountPrompt,
                  progressText: '',
                ),
              ],
              // The manifest could not be confirmed: show no custody state.
              error: (_, __) => const [TransportManualProcedurePanel()],
              data: (data) => _manifestRows(context, ref, data, online, queued),
            ),
          ],
        ),
      ),
    );
  }

  List<Widget> _manifestRows(
    BuildContext context,
    WidgetRef ref,
    TransportManifest data,
    bool online,
    List<Map<String, dynamic>> queued,
  ) {
    final queuedStudents = {for (final q in queued) q['student_id']};
    return [
      TransportHeadcountBanner(
        prompt: data.headcountPrompt,
        // Offline the count is not confirmed, so it is not shown.
        progressText: online ? data.progressText : '',
      ),
      if (!online) const TransportManualProcedurePanel(),
      if (data.uncertainCount > 0)
        const TransportManualProcedurePanel(
          detail: TransportCopy.handoverUnconfirmed,
        ),
      if (data.learners.isEmpty)
        const Padding(
          padding: EdgeInsets.all(16),
          child: Text(
            "No learners on this manifest. Follow the school's manual transport procedure.",
          ),
        ),
      for (final learner in data.learners)
        TransportLearnerTile(
          learner: learner,
          view: queuedStudents.contains(learner.studentId)
              ? TransportRowView.savedOnDevice
              : online
                  ? TransportRowView.confirmed
                  : TransportRowView.unconfirmed,
          onBoard: () => _board(context, ref, learner),
          onAlight: () => _alight(context, ref, learner),
        ),
    ];
  }

  Future<void> _board(
    BuildContext context,
    WidgetRef ref,
    TransportManifestLearner learner,
  ) async {
    final eventId = _uuid.v4();
    final result = await ref.read(transportCaptureServiceProvider).capture(
          transportBoardingOfflineAction,
          eventId,
          transportBoardingPayload(
            tripId: tripId,
            eventId: eventId,
            studentId: learner.studentId,
            capturedAt: DateTime.now(),
          ),
        );
    if (context.mounted) _report(context, ref, result);
  }

  Future<void> _alight(
    BuildContext context,
    WidgetRef ref,
    TransportManifestLearner learner,
  ) async {
    final input = await showTransportAlightSheet(context, learner.name);
    if (input == null) return;
    final eventId = _uuid.v4();
    final result = await ref.read(transportCaptureServiceProvider).capture(
          transportAlightingOfflineAction,
          eventId,
          transportAlightingPayload(
            tripId: tripId,
            eventId: eventId,
            studentId: learner.studentId,
            capturedAt: DateTime.now(),
            outcome: input.outcome,
            recipientRef: input.recipientRef,
            verificationRef: input.verificationRef,
          ),
        );
    if (context.mounted) _report(context, ref, result);
  }

  void _report(
    BuildContext context,
    WidgetRef ref,
    TransportCaptureResult result,
  ) {
    final words = result.shown(context.syncL10n.syncNotSentNothingSaved);
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(words)));
    ref.invalidate(transportManifestProvider(tripId));
  }
}

class _OfflineBanner extends StatelessWidget {
  final bool online;
  final int queuedCount;

  const _OfflineBanner({required this.online, required this.queuedCount});

  @override
  Widget build(BuildContext context) => ListTile(
        key: const Key('transport-offline-banner'),
        leading: Icon(online ? Icons.cloud_upload_outlined : Icons.cloud_off),
        title: Text(online ? 'Waiting to confirm' : 'You are offline'),
        subtitle: Text(
          '$queuedCount capture(s) saved on this device, not confirmed. '
          '${TransportCopy.notConfirmedManual}',
        ),
      );
}
