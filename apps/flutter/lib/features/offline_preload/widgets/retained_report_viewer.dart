import 'package:material_ui/material_ui.dart';
import 'package:intl/intl.dart';

import '../../../core/offline/pull/retained_report_client.dart';

/// Shows a retained report's as-of identity (FR-005). It always states that
/// the copy is not current and that viewing it does not renew access; a
/// locked or purged report shows only its lock reason.
class RetainedReportViewer extends StatelessWidget {
  const RetainedReportViewer({super.key, required this.result});

  final RetainedReportResult result;

  @override
  Widget build(BuildContext context) {
    final copy = result.copy;
    if (copy == null) {
      return ListTile(
        key: const Key('retained-report-locked'),
        leading: const Icon(Icons.lock_outline),
        title: const Text('Report locked'),
        subtitle: Text(_lockCopy(result.lockReason)),
      );
    }
    final format = DateFormat.yMMMd().add_jm();
    return Card(
      key: const Key('retained-report-visible'),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              copy.reportKind,
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 8),
            Text(
              'As of: ${copy.asOfIdentity}',
              key: const Key('retained-report-as-of'),
            ),
            Text('Observed ${format.format(copy.asOfObservedAt.toLocal())}'),
            Text('Locks ${format.format(copy.expiresAt.toLocal())}'),
            const SizedBox(height: 8),
            const Text(
              'This is a saved copy, not current data. Viewing it does not '
              'extend your access.',
              key: Key('retained-report-not-current'),
            ),
            if (result.offline) const Text('Shown offline from this device.'),
          ],
        ),
      ),
    );
  }

  static String _lockCopy(String? reason) => switch (reason) {
        'SYNC.REPORT.REVOKED' => 'Access to this report was withdrawn.',
        'SYNC.REPORT.EXPIRED' || 'REPORT_EXPIRED' => 'This report has expired.',
        'NOT_RETAINED' => 'This report is not saved on this device.',
        'CLOCK_ROLLBACK' => 'The device clock moved backwards; reconnect.',
        'PARTITION_FENCED' =>
          'This report belongs to another account or school.',
        'PROFILE_DISABLED' => 'Offline reports are not enabled.',
        _ => 'This report cannot be shown (${reason ?? 'unknown'}).',
      };
}
