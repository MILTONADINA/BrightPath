import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/offline/connectivity_monitor.dart';
import '../data/asset_custody_snapshot.dart';
import '../domain/asset_release_admission.dart';
import '../providers/asset_providers.dart';
import '../providers/asset_scan_session.dart';
import 'asset_manual_entry.dart';
import 'asset_unavailable_view.dart';
import 'scan_results_view.dart';

/// US-58.6 native scanner. Captures are typed FR-013 intents; offline they
/// stay "Not yet applied - will be checked against current custody" until the
/// server revalidates each one against current custody.
class AssetScanScreen extends ConsumerWidget {
  const AssetScanScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final admitted = ref.watch(
      assetOperationAdmittedProvider(AssetNativeOperation.scanIntents),
    );
    final scope = ref.watch(assetActorScopeProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Scan assets')),
      body: !admitted
          ? const AssetUnavailableView()
          : scope == null
          ? const AssetUnavailableView.noScope()
          : _AssetScanBody(scope: scope),
    );
  }
}

class _AssetScanBody extends ConsumerStatefulWidget {
  const _AssetScanBody({required this.scope});

  final AssetActorScope scope;

  @override
  ConsumerState<_AssetScanBody> createState() => _AssetScanBodyState();
}

class _AssetScanBodyState extends ConsumerState<_AssetScanBody> {
  late final AssetScanSession _session = AssetScanSession(
    scope: widget.scope,
    deviceId: ref.read(assetScanDeviceIdProvider),
    snapshot: ref.read(assetCustodySnapshotProvider),
    repository: ref.read(assetJourneysRepositoryProvider),
    newId: ref.read(assetIdGeneratorProvider),
    clock: ref.read(assetClockProvider),
  );

  @override
  void dispose() {
    _session.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final online = ref.watch(isOnlineProvider);
    return ListenableBuilder(
      listenable: _session,
      builder: (context, _) {
        final canSend =
            online && !_session.submitting && _session.sendableCount > 0;
        return Column(
          children: [
            if (!online)
              const AssetOfflineBanner(
                message:
                    'You are offline. Scans are captured here and '
                    'shown as: $assetNotYetApplied. They are kept on this '
                    'screen only and are sent when you press Send online.',
              ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  AssetManualEntry(session: _session),
                  const SizedBox(height: 16),
                  Semantics(
                    container: true,
                    liveRegion: true,
                    child: Text(
                      _session.announcement,
                      key: const Key('asset-scan-announcement'),
                    ),
                  ),
                  const SizedBox(height: 8),
                  ScanResultsView(captures: _session.captures),
                ],
              ),
            ),
            SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: FilledButton.icon(
                  key: const Key('asset-scan-send-button'),
                  style: FilledButton.styleFrom(
                    minimumSize: const Size.fromHeight(48),
                  ),
                  onPressed: canSend ? _session.submit : null,
                  icon: _session.submitting
                      ? const SizedBox.square(
                          dimension: 20,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.send),
                  label: Text(
                    online
                        ? 'Send ${_session.sendableCount} scans'
                        : 'Send when online',
                  ),
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}
