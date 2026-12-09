import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/offline/connectivity_monitor.dart';
import '../domain/asset_release_admission.dart';
import '../models/asset_handover_ack.dart';
import '../providers/asset_providers.dart';
import '../providers/handover_ack_session.dart';
import 'asset_unavailable_view.dart';

/// US-58.2 recipient screen: one "Acknowledge" action and an explicit
/// offline message. Acknowledgement needs a connection and is never queued.
class HandoverAckScreen extends ConsumerWidget {
  const HandoverAckScreen({super.key, required this.handoverId, this.label});

  final String handoverId;

  /// Optional asset description passed by the caller (display only).
  final String? label;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final admitted = ref.watch(
      assetOperationAdmittedProvider(AssetNativeOperation.handoverAcknowledge),
    );
    final scope = ref.watch(assetActorScopeProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Asset handover')),
      body: !admitted
          ? const AssetUnavailableView()
          : scope == null
          ? const AssetUnavailableView.noScope()
          : _HandoverAckBody(
              handoverId: handoverId,
              label: label,
              scope: scope,
            ),
    );
  }
}

class _HandoverAckBody extends ConsumerStatefulWidget {
  const _HandoverAckBody({
    required this.handoverId,
    required this.scope,
    this.label,
  });

  final String handoverId;
  final String? label;
  final AssetActorScope scope;

  @override
  ConsumerState<_HandoverAckBody> createState() => _HandoverAckBodyState();
}

class _HandoverAckBodyState extends ConsumerState<_HandoverAckBody> {
  late final HandoverAckSession _session = HandoverAckSession(
    handoverId: widget.handoverId,
    scope: widget.scope,
    repository: ref.read(assetJourneysRepositoryProvider),
    intentId: ref.read(assetIdGeneratorProvider)(),
  );

  @override
  void dispose() {
    _session.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final online = ref.watch(isOnlineProvider);
    final theme = Theme.of(context);
    return ListenableBuilder(
      listenable: _session,
      builder: (context, _) {
        final status = _session.status;
        final enabled = online && _session.canAcknowledge;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (!online)
              const AssetOfflineBanner(
                message:
                    'You are offline. Acknowledgement needs a '
                    'connection and is not saved for later. Connect, then '
                    'press Acknowledge.',
              ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      widget.label ?? 'An asset has been handed over to you',
                      style: theme.textTheme.titleLarge,
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 16),
                    Semantics(
                      container: true,
                      liveRegion: true,
                      child: Text(
                        handoverAckMessage(status),
                        key: const Key('handover-ack-status'),
                        textAlign: TextAlign.center,
                        style: theme.textTheme.bodyLarge,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: FilledButton(
                  key: const Key('handover-ack-button'),
                  style: FilledButton.styleFrom(
                    minimumSize: const Size.fromHeight(48),
                  ),
                  onPressed: enabled ? _session.acknowledge : null,
                  child: status == HandoverAckStatus.submitting
                      ? Semantics(
                          label: 'Sending acknowledgement',
                          child: const SizedBox.square(
                            dimension: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                        )
                      : const Text('Acknowledge'),
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}
