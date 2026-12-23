import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/native_offline_admission.dart';
import '../../../core/offline/sync_owner_scope.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_replay_actions.dart';
import '../../../core/offline/sync_replay_scope.dart';
import '../../../core/offline/sync_school_stamp.dart';
import '../../../core/offline/sync_service.dart';
import '../../../l10n/sync/sync_l10n.dart';
import '../providers/security_providers.dart';
import 'incident_payload_validator.dart';
import 'security_outbox_failure.dart';

typedef IncidentCreate = Future<void> Function(Map<String, dynamic> body);
typedef IncidentEnqueue = Future<void> Function(SyncOperation operation);
typedef IncidentComplete = Future<void> Function(String operationId);

class IncidentSaveResult {
  final bool success;
  final bool savedOffline;
  final String? errorMessage;

  const IncidentSaveResult({
    required this.success,
    this.savedOffline = false,
    this.errorMessage,
  }) : nothingSaved = false;

  /// The send failed and the report could not be kept on the device.
  IncidentSaveResult.unsent()
      : success = false,
        savedOffline = false,
        nothingSaved = true,
        errorMessage = notSentNothingSaved;

  final bool nothingSaved;
}

/// Saves a field incident online or durably under its original owner.
class IncidentSaveService {
  final IncidentCreate _create;
  final bool Function() _isOnline;
  final IncidentEnqueue _enqueue;
  final SyncOwnerScope Function() _owner;
  final IncidentComplete _complete;
  final IncidentComplete _commit;
  final IncidentComplete _keep;
  final bool Function(SyncOperation) _keeps;

  IncidentSaveService(WidgetRef ref)
      : _keeps = isKeepable,
        _create = ref.read(securityApiProvider).createIncident,
        _isOnline = (() => ref.read(isOnlineProvider)),
        // Feature 27 FR-003: the online outbox journal is not offline
        // queueing; an offline save is refused unless the profile admits it.
        _enqueue = ((operation) => ref.read(syncQueueProvider).enqueue(
              ref.read(isOnlineProvider)
                  ? operation
                  : ref.read(offlineQueueGateProvider).admit(operation),
            )),
        _complete = ((id) => ref.read(syncQueueProvider).markCompleted(id)),
        _commit = ((id) => ref.read(syncQueueProvider).markCommitted(id)),
        _keep = ((_) => ref.read(syncQueueProvider).settleCustody()),
        _owner = (() {
          final auth = ref.read(authProvider);
          return SyncOwnerScope.require(
            tenantId: auth.tenantId,
            userId: auth.user?.id,
          );
        });

  @visibleForTesting
  IncidentSaveService.withDeps({
    required IncidentCreate create,
    required bool Function() isOnline,
    required IncidentEnqueue enqueue,
    required SyncOwnerScope Function() owner,
    IncidentComplete? complete,
    IncidentComplete? commit,
    IncidentComplete? keep,
    bool Function(SyncOperation)? keeps,
  })  : _keep = keep ?? ((_) async {}),
        _keeps = keeps ?? isKeepable,
        _create = create,
        _isOnline = isOnline,
        _enqueue = enqueue,
        _owner = owner,
        _complete = complete ?? ((_) async {}),
        _commit = commit ?? complete ?? ((_) async {});

  Future<IncidentSaveResult> save(Map<String, dynamic> body) async {
    final payload = Map<String, dynamic>.from(body);
    final validationError = normalizeAndValidateIncidentPayload(payload);
    if (validationError != null) {
      return IncidentSaveResult(success: false, errorMessage: validationError);
    }
    final incidentId = payload['id'] as String;
    late final SyncOwnerScope owner;
    try {
      owner = _owner();
    } catch (error) {
      return IncidentSaveResult(success: false, errorMessage: error.toString());
    }

    final operation = SyncOperation(
      id: 'security_incident_$incidentId',
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'security_incident:$incidentId',
      tenantId: owner.tenantId,
      userId: owner.userId,
      data: {
        ...payload,
        offlineActionKey: createSecurityIncidentOfflineAction,
      },
    );
    // Feature 27 FR-005: a report that may not be kept is still sent.
    final kept = _keeps(operation);
    if (kept) {
      try {
        await _enqueue(operation);
      } catch (error) {
        return IncidentSaveResult(
          success: false,
          errorMessage: error is StateError ? error.message : error.toString(),
        );
      }
    }

    if (!_isOnline()) {
      return kept
          ? const IncidentSaveResult(success: true, savedOffline: true)
          : IncidentSaveResult.unsent();
    }
    try {
      await runInSyncReplayScope(operation, () => _create(payload));
      if (kept) await _commit(operation.id);
      return const IncidentSaveResult(success: true);
    } catch (error) {
      if (retainSecurityOutboxAfter(error)) {
        if (!kept) return IncidentSaveResult.unsent();
        await _keep(operation.id);
        return const IncidentSaveResult(success: true, savedOffline: true);
      }
      if (kept) await _complete(operation.id);
      return IncidentSaveResult(
        success: false,
        errorMessage: error.toString(),
      );
    }
  }
}

void showIncidentSaveSnackBar(
  BuildContext context, {
  required IncidentSaveResult result,
}) {
  if (!context.mounted) return;
  final text = switch (result) {
    IncidentSaveResult(success: true, savedOffline: true) =>
      context.syncL10n.syncIncidentNotSent,
    IncidentSaveResult(success: true) => 'Incident reported',
    IncidentSaveResult(nothingSaved: true) =>
      context.syncL10n.syncNotSentNothingSaved,
    _ => 'Failed to report incident: ${result.errorMessage}',
  };
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
}
