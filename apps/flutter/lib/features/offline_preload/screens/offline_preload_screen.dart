import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/pull/dataset_label.dart';
import '../../../core/offline/pull/lease_holder.dart';
import '../../../core/offline/pull/retained_report_client.dart';
import '../providers/offline_preload_providers.dart';
import '../widgets/dataset_status_card.dart';
import '../widgets/retained_report_viewer.dart';

/// Offline preload (US-57.1): lists the one named dataset with its
/// UNAVAILABLE/STALE label and reasons, or for a complete compatible
/// descriptor its freshness and device-loss boundary. Preload is refused when
/// the journey is not admitted or the native profile is off (deny by default).
/// Mounted at /offline/preload by the flutter-status-conflict group.
class OfflinePreloadScreen extends ConsumerStatefulWidget {
  const OfflinePreloadScreen({super.key});

  @override
  ConsumerState<OfflinePreloadScreen> createState() =>
      _OfflinePreloadScreenState();
}

class _OfflinePreloadScreenState extends ConsumerState<OfflinePreloadScreen> {
  DatasetLabel? _label;
  String? _message;
  bool _busy = false;
  RetainedReportResult? _report;
  final _reportId = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _refresh());
  }

  @override
  void dispose() {
    _reportId.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    await ref.read(partitionFenceSyncProvider.future);
    final partition = ref.read(activePreloadPartitionProvider);
    final online = ref.read(isOnlineProvider);
    final label = partition == null
        ? const DatasetLabel(
            state: DatasetDisplayState.unavailable,
            reasons: ['NO_AUTHORIZED_SCOPE'],
          )
        : await ref
            .read(offlinePreloadRepositoryProvider)
            .label(partition, online: online);
    if (mounted) setState(() => _label = label);
  }

  Future<void> _run(Future<String?> Function() action) async {
    setState(() => _busy = true);
    final message = await action();
    if (!mounted) return;
    setState(() {
      _busy = false;
      _message = message == null ? null : describeDatasetReason(message);
    });
    await _refresh();
  }

  Future<String?> _preload() async {
    final partition = ref.read(activePreloadPartitionProvider);
    if (partition == null) return 'NO_AUTHORIZED_SCOPE';
    return ref.read(offlinePreloadRepositoryProvider).preload(partition);
  }

  Future<String?> _renew() async {
    final partition = ref.read(activePreloadPartitionProvider);
    if (partition == null) return 'NO_AUTHORIZED_SCOPE';
    if (!ref.read(isOnlineProvider)) return 'Renewal needs a connection';
    final outcome = await ref.read(leaseHolderProvider).renew(partition);
    return switch (outcome) {
      RenewOutcome.renewed => null,
      RenewOutcome.deferred => 'Too many requests; wait a moment and try again',
      _ => 'Renewal: ${outcome.name}',
    };
  }

  Future<void> _openReport() async {
    final partition = ref.read(activePreloadPartitionProvider);
    if (partition == null) return;
    final result = await ref.read(retainedReportClientProvider).open(
          partition,
          _reportId.text.trim(),
          online: ref.read(isOnlineProvider),
        );
    if (mounted) setState(() => _report = result);
  }

  @override
  Widget build(BuildContext context) {
    final partition = ref.watch(activePreloadPartitionProvider);
    final repo = ref.watch(offlinePreloadRepositoryProvider);
    final refusal = partition == null
        ? 'NO_AUTHORIZED_SCOPE'
        : repo.activationRefusal(partition);
    final label = _label;
    return Scaffold(
      appBar: AppBar(title: const Text('Offline data')),
      body: RefreshIndicator(
        onRefresh: _refresh,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            if (label == null)
              const Center(child: CircularProgressIndicator())
            else
              DatasetStatusCard(
                datasetName: 'Staff school day data',
                label: label,
              ),
            const SizedBox(height: 12),
            if (refusal != null)
              Text(
                'Download unavailable: ${describeDatasetReason(refusal)}',
                key: const Key('preload-refusal'),
              ),
            if (_message != null)
              Text(_message!, key: const Key('preload-message')),
            const SizedBox(height: 8),
            Wrap(
              spacing: 12,
              children: [
                FilledButton(
                  key: const Key('preload-button'),
                  onPressed:
                      refusal != null || _busy ? null : () => _run(_preload),
                  child: const Text('Download for offline use'),
                ),
                OutlinedButton(
                  key: const Key('renew-button'),
                  onPressed:
                      refusal != null || _busy ? null : () => _run(_renew),
                  child: const Text('Renew offline access'),
                ),
              ],
            ),
            const Divider(height: 32),
            TextField(
              controller: _reportId,
              decoration: const InputDecoration(labelText: 'Saved report id'),
            ),
            const SizedBox(height: 8),
            OutlinedButton(
              key: const Key('open-report-button'),
              onPressed: partition == null ? null : _openReport,
              child: const Text('Open saved report'),
            ),
            if (_report != null) RetainedReportViewer(result: _report!),
          ],
        ),
      ),
    );
  }
}
