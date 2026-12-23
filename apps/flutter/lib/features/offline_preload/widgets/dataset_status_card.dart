import 'package:material_ui/material_ui.dart';
import 'package:intl/intl.dart';

import '../../../core/offline/pull/dataset_label.dart';

/// Human copy for a coded reason. Unknown codes are shown verbatim so no
/// reason is ever hidden.
String describeDatasetReason(String code) => switch (code) {
      'FIRST_RUN_OFFLINE' => 'Not downloaded yet, and this device is offline',
      'NOT_PRELOADED' => 'Not downloaded to this device yet',
      'PARTIAL_PAGE' => 'Only part of the data was downloaded',
      'CURSOR_GAP' => 'The download lost continuity; download it again',
      'CAPACITY_CAP_REACHED' => 'Too much data for this device\'s limit',
      'STORAGE_BOUND_EXCEEDED' =>
        'This download is larger than the storage limit for this data',
      'RATE_LIMITED_DEFERRED' =>
        'Too many requests; wait a moment and try again',
      'EXPIRY_POLICY_UNSET' => 'No expiry has been set for this data yet',
      'NO_AUTHORIZED_SCOPE' => 'You have no access to this school\'s data',
      'SCOPE_REVOKED' ||
      'SYNC.PRELOAD.SCOPE_REVOKED' =>
        'Your access to this data was removed',
      'SCOPE_NARROWED' ||
      'SYNC.PRELOAD.SCOPE_NARROWED' =>
        'Your access to this data changed',
      'LEASE_EXPIRED' || 'SYNC.LEASE.EXPIRED' => 'Offline access has expired',
      'LEASE_REVOKED' || 'SYNC.LEASE.REVOKED' => 'Offline access was withdrawn',
      'LEASE_UNAVAILABLE' => 'Offline access is not available',
      'CLOCK_ROLLBACK' => 'The device clock moved backwards; reconnect',
      'PARTITION_FENCED' => 'Belongs to another account, school or role',
      'JOURNEY_NOT_ADMITTED' => 'Offline use is not enabled for this data',
      'LOCAL_STORE_UNAVAILABLE' => 'This device cannot store this data yet',
      'SCHEMA_INCOMPATIBLE' => 'This app version cannot read this data',
      'SIGN_IN_REQUIRED' => 'Sign in again to continue',
      _ => code,
    };

/// One dataset with its label (FR-001, FR-002). A complete dataset shows its
/// observation time ("as of", never "current") and its device-loss boundary.
class DatasetStatusCard extends StatelessWidget {
  const DatasetStatusCard({
    super.key,
    required this.datasetName,
    required this.label,
  });

  final String datasetName;
  final DatasetLabel label;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    final (title, color, icon) = switch (label.state) {
      DatasetDisplayState.completeAsOf => (
          'Complete',
          scheme.primary,
          Icons.cloud_done_outlined
        ),
      DatasetDisplayState.stale => (
          'STALE',
          scheme.error,
          Icons.lock_clock_outlined
        ),
      DatasetDisplayState.unavailable => (
          'UNAVAILABLE',
          scheme.outline,
          Icons.cloud_off_outlined
        ),
    };
    final observed = label.observedAt;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(icon, color: color, semanticLabel: title),
                const SizedBox(width: 8),
                Expanded(child: Text(datasetName, style: text.titleMedium)),
                Semantics(
                  label: 'Dataset status $title',
                  child: Chip(label: Text(title)),
                ),
              ],
            ),
            if (observed != null) ...[
              const SizedBox(height: 8),
              Text(
                'As of ${DateFormat.yMMMd().add_jm().format(observed.toLocal())}',
                key: const Key('dataset-observed-at'),
              ),
            ],
            for (final reason in label.reasons)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(
                  '• ${describeDatasetReason(reason)}',
                  key: Key('dataset-reason-$reason'),
                ),
              ),
            if (label.isComplete && label.deviceLossBoundary != null) ...[
              const SizedBox(height: 12),
              Text('If this device is lost', style: text.labelLarge),
              Text(
                label.deviceLossBoundary!,
                key: const Key('dataset-device-loss-boundary'),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
