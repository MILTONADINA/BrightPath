import 'package:uuid/uuid.dart';

import 'sync_operation.dart';

/// Offline sync-op builders for the FIELD workflows (clinic visits, security
/// patrol rounds). Same critical contract as [SyncPayloads]: `data` must match
/// the backend single-record sync DTOs exactly (snake_case, whitelisted keys),
/// because replay POSTs it verbatim to `/sync/record/:table` validated with
/// forbidNonWhitelisted. Guarded by sync_payloads_contract_test.dart.
///
/// Both builders carry the ON-DEVICE capture time (visit_date/visit_time,
/// round_time): a record logged offline and synced hours later must keep the
/// time it actually happened — the DB defaults would stamp it with the SYNC
/// time, corrupting history, today-views, and daily stats.
class SyncFieldPayloads {
  const SyncFieldPayloads._();

  static const _uuid = Uuid();

  /// One offline operation for a clinic visit. tenant_id + attended_by are
  /// server-derived (never sent). [visitId] is a client-generated UUID reused
  /// across replays so the server upsert is idempotent. [status] must be one
  /// of the DB-backed clinicVisitStatuses (observation|discharged|admitted|
  /// referred) — anything else fails every replay.
  static SyncOperation clinicVisitOp({
    required String visitId,
    required String studentId,
    required String complaint,
    required String tenantId,
    String userId = '',
    String? visitDate,
    String? visitTime,
    String? diagnosis,
    String? treatment,
    String? prescription,
    num? temperature,
    String? bloodPressure,
    num? weight,
    String? referredTo,
    bool? returnToClass,
    String? notes,
    String? status,
    String? baseUpdatedAt,
  }) {
    if (temperature != null &&
        (temperature.toDouble() * 10).roundToDouble() !=
            temperature.toDouble() * 10) {
      throw ArgumentError.value(
        temperature,
        'temperature',
        'must use at most one decimal place',
      );
    }
    return SyncOperation(
      id: _uuid.v4(),
      type: SyncOperationType.create,
      table: 'clinic_visits',
      entityId: visitId,
      tenantId: tenantId,
      userId: userId,
      data: <String, dynamic>{
        'id': visitId,
        'student_id': studentId,
        'complaint': complaint,
        if (visitDate != null) 'visit_date': visitDate,
        if (visitTime != null) 'visit_time': visitTime,
        if (diagnosis != null) 'diagnosis': diagnosis,
        if (treatment != null) 'treatment': treatment,
        if (prescription != null) 'prescription': prescription,
        if (temperature != null) 'temperature': temperature,
        if (bloodPressure != null) 'blood_pressure': bloodPressure,
        if (weight != null) 'weight': weight,
        if (referredTo != null) 'referred_to': referredTo,
        if (returnToClass != null) 'return_to_class': returnToClass,
        if (notes != null) 'notes': notes,
        if (status != null) 'status': status,
        if (baseUpdatedAt != null) '_base_updated_at': baseUpdatedAt,
      },
    );
  }

  /// One offline operation for a security patrol round. tenant_id + officer_id
  /// are server-derived. [roundId] is a client-generated UUID reused across
  /// replays for idempotency. [roundTime] is the ISO8601 on-device patrol time.
  static SyncOperation securityRoundOp({
    required String roundId,
    required String checkpoint,
    required String tenantId,
    String userId = '',
    String? roundTime,
    String? status,
    String? notes,
    String? baseUpdatedAt,
  }) {
    return SyncOperation(
      id: _uuid.v4(),
      type: SyncOperationType.create,
      table: 'security_rounds',
      entityId: roundId,
      tenantId: tenantId,
      userId: userId,
      data: <String, dynamic>{
        'id': roundId,
        'checkpoint': checkpoint,
        if (roundTime != null) 'round_time': roundTime,
        if (status != null) 'status': status,
        if (notes != null) 'notes': notes,
        if (baseUpdatedAt != null) '_base_updated_at': baseUpdatedAt,
      },
    );
  }
}
