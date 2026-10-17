import '../../../core/offline/sync_owner_scope.dart';
import '../../../core/offline/sync_payloads_field_ops.dart';
import '../../../core/offline/sync_queue.dart';

final class ClinicVisitOccurrence {
  final String date;
  final String time;

  ClinicVisitOccurrence.from(DateTime captured)
      : date = captured.toIso8601String().split('T').first,
        time = captured.toIso8601String().split('T').last.substring(0, 8);
}

Future<void> enqueueClinicVisitOffline({
  required Future<void> Function(SyncOperation) enqueue,
  required SyncOwnerScope owner,
  required ClinicVisitOccurrence occurrence,
  required String visitId,
  required String studentId,
  required String complaint,
  String? diagnosis,
  String? treatment,
  num? temperature,
  String? notes,
  bool? returnToClass,
  String? status,
}) =>
    enqueue(
      SyncFieldPayloads.clinicVisitOp(
        visitId: visitId,
        studentId: studentId,
        complaint: complaint,
        tenantId: owner.tenantId,
        userId: owner.userId,
        visitDate: occurrence.date,
        visitTime: occurrence.time,
        diagnosis: diagnosis,
        treatment: treatment,
        temperature: temperature,
        notes: notes,
        returnToClass: returnToClass,
        status: status,
      ),
    );
