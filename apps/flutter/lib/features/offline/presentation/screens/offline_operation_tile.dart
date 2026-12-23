import 'package:material_ui/material_ui.dart';

import '../../../../core/offline/native_offline_boundary.dart';
import '../../../../core/offline/native_operation_catalogue.dart';
import '../../../../l10n/app_localizations_generated/l10n/app_localizations.dart';
import '../../../../l10n/l10n_context.dart';
import '../offline_work_copy.dart';
import 'offline_section_entries.dart';

/// Human label of a catalogue operation; unknown ids get a neutral label.
String offlineOperationLabel(AppLocalizations l10n, String operationId) =>
    switch (operationId) {
      NativeCatalogueOperation.attendanceCommit =>
        l10n.offlineOperationAttendance,
      NativeCatalogueOperation.gradeRecord => l10n.offlineOperationGrades,
      NativeCatalogueOperation.clinicVisitRecord =>
        l10n.offlineOperationClinicVisits,
      NativeCatalogueOperation.securityRoundRecord =>
        l10n.offlineOperationSecurityRounds,
      NativeCatalogueOperation.securityIncidentReport =>
        l10n.offlineOperationIncidents,
      NativeCatalogueOperation.conversationStart =>
        l10n.offlineOperationConversations,
      NativeCatalogueOperation.messageSend => l10n.offlineOperationMessages,
      NativeCatalogueOperation.fileUploadTransfer =>
        l10n.offlineOperationFileUploads,
      paymentSettlementOperationId => l10n.offlineOperationFeePayment,
      _ => l10n.offlineOperationOther,
    };

/// "Ready" and a waiting count rest on the saved work having been read.
bool _restsOnUnreadCounts(OfflineSectionEntry entry) =>
    entry.countsRead != OfflineWorkRead.complete &&
    (entry.status == OfflineEntryStatus.ready ||
        entry.status == OfflineEntryStatus.queued);

/// Status text; never "saved" (feature 27 US-27.4).
String offlineStatusLabel(AppLocalizations l10n, OfflineSectionEntry entry) {
  if (_restsOnUnreadCounts(entry)) {
    return entry.countsRead == OfflineWorkRead.checking
        ? offlineStatusChecking
        : offlineStatusUnavailable;
  }
  return switch (entry.status) {
    OfflineEntryStatus.ready => l10n.offlineStatusReady,
    OfflineEntryStatus.queued => l10n.offlineStatusQueued(entry.queued),
    OfflineEntryStatus.needsAttention => l10n.offlineStatusNeedsAttention,
    OfflineEntryStatus.needsConnection => l10n.offlineStatusNeedsConnection,
  };
}

IconData _iconFor(OfflineSectionEntry entry) {
  if (_restsOnUnreadCounts(entry)) return Icons.help_outline;
  return switch (entry.status) {
    OfflineEntryStatus.ready => Icons.check_circle_outline,
    OfflineEntryStatus.queued => Icons.schedule,
    OfflineEntryStatus.needsAttention => Icons.error_outline,
    OfflineEntryStatus.needsConnection => Icons.cloud_off_outlined,
  };
}

/// One admitted operation with its status. The state is carried by text and
/// icon shape, not colour alone; the row is at least 48 dp tall.
class OfflineOperationTile extends StatelessWidget {
  const OfflineOperationTile({super.key, required this.entry});

  final OfflineSectionEntry entry;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final label = offlineOperationLabel(l10n, entry.catalogueOperationId);
    final status = offlineStatusLabel(l10n, entry);
    final note =
        entry.effectfulProvider ? l10n.offlinePendingReconciliation : null;
    final scheme = Theme.of(context).colorScheme;
    return Semantics(
      key: Key('offline-entry-${entry.catalogueOperationId}'),
      container: true,
      label: [label, status, if (note != null) note].join('. '),
      child: ExcludeSemantics(
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 48),
          child: ListTile(
            leading: Icon(
              _iconFor(entry),
              color: entry.status == OfflineEntryStatus.needsAttention
                  ? scheme.error
                  : scheme.onSurfaceVariant,
            ),
            title: Text(label),
            subtitle: Text(
              note == null ? status : '$status\n$note',
              key: Key('offline-status-${entry.catalogueOperationId}'),
            ),
            isThreeLine: note != null,
          ),
        ),
      ),
    );
  }
}
