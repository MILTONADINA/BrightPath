import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_read_model_handoff.dart';
import '../models/clinic_visit.dart';

Future<void> acknowledgeClinicVisitHandoffs(
  SyncQueueManager queue,
  Iterable<ClinicVisit> rows,
) {
  final ids = rows.map((row) => row.id).toSet();
  return acknowledgeCommittedWhere(
    queue,
    (operation) =>
        operation.table == 'clinic_visits' && ids.contains(operation.entityId),
  );
}
