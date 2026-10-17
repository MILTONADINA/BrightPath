import '../../../core/offline/sync_operation.dart';
import '../../../core/offline/pending_read_model.dart';
import '../models/clinic_visit.dart';

List<ClinicVisit> queuedClinicVisits(List<SyncOperation> operations) => [
      for (final op in operations)
        ClinicVisit.fromJson(op.data).copyWithLocalSyncStatus(op.status.name),
    ];

List<ClinicVisit> mergeClinicVisits(
  List<ClinicVisit> server,
  List<ClinicVisit> queued,
) =>
    mergeQueuedRecords(server, queued, (visit) => visit.id);

List<ClinicVisit> visitsForDay(List<ClinicVisit> visits, String calendarDay) =>
    visits.where((visit) => visit.visitDate == calendarDay).toList();
