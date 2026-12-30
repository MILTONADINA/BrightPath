import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../data/queued_observations.dart';
import '../data/security_error_code.dart';
import '../models/round_view.dart';
import '../providers/round_providers.dart';
import '../widgets/checkpoint_tile.dart';
import '../widgets/security_outage_panel.dart';
import 'round_progress_header.dart';
import 'todays_rounds_screen.dart' show RoundsCopy;

/// Round detail (US-33.2): checkpoint checklist with provenance chips. Progress
/// is ONLY the server's "N of M checkpoints observed" text or its computed
/// state; the device never declares a round complete (FR-011). Offline, the
/// checklist comes from the officer's own assignment loaded this session.
class RoundDetailScreen extends ConsumerWidget {
  const RoundDetailScreen({super.key, required this.roundId});

  final String roundId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final view = ref.watch(roundViewProvider(roundId));
    final outage = ref.watch(securityOutageProvider);
    final queued = ref.watch(queuedRoundObservationsProvider(roundId));
    final server = view.value;
    final pending = unsyncedOnly(queued, server?.observations ?? const []);
    final checkpoints =
        server?.requiredCheckpoints ??
        cachedAssignment(ref, roundId)?.requiredCheckpoints;

    final denied = _isDenied(view.error);
    return Scaffold(
      appBar: AppBar(title: const Text('Round')),
      floatingActionButton: checkpoints == null || denied
          ? null
          : FloatingActionButton.extended(
              onPressed: () => _record(context, null),
              icon: const Icon(Icons.add_task),
              label: const Text('Record observation'),
            ),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(roundViewProvider(roundId).future),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
          children: [
            SecurityOutagePanel(queuedSummary: queuedSummaryText(pending)),
            if (denied)
              const Text(RoundsCopy.denied)
            else ...[
              RoundProgressHeader(
                view: server,
                loading: view.isLoading && server == null,
                outage: outage,
                pendingCount: pending.length,
              ),
              const SizedBox(height: 12),
              if (checkpoints == null && !view.isLoading)
                const Text(RoundsCopy.loadFailed),
              for (final checkpoint in checkpoints ?? const <String>[])
                _tile(context, checkpoint, server, pending),
            ],
          ],
        ),
      ),
    );
  }

  Widget _tile(
    BuildContext context,
    String checkpoint,
    RoundView? server,
    List<QueuedObservation> pending,
  ) {
    final state = checkpointState(
      checkpoint,
      server?.observations ?? const [],
      pending,
    );
    return CheckpointTile(
      checkpoint: checkpoint,
      display: state.display,
      latest: state.latest,
      onRecord: () => _record(context, checkpoint),
    );
  }

  void _record(BuildContext context, String? checkpoint) {
    final query = checkpoint == null
        ? ''
        : '?checkpoint=${Uri.encodeQueryComponent(checkpoint)}';
    context.push('/security/rounds/$roundId/observe$query');
  }

  bool _isDenied(Object? error) {
    if (error == null) return false;
    final status = SecurityApiError.from(error)?.status;
    return status == 403 || status == 404;
  }
}

/// The offline banner's exact statement of what is queued (Screen
/// Requirements). Null when nothing is queued.
String? queuedSummaryText(List<QueuedObservation> pending) {
  if (pending.isEmpty) return null;
  final n = pending.length;
  return n == 1
      ? '1 checkpoint observation is saved on this device and will be sent '
            'when the connection returns.'
      : '$n checkpoint observations are saved on this device and will be '
            'sent when the connection returns.';
}
