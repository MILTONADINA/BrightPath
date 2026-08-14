import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_owner_scope.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_replay_actions.dart';
import '../../../core/offline/sync_retry_policy.dart';
import '../../../core/offline/sync_service.dart';
import '../providers/security_providers.dart';
import 'incident_payload_validator.dart';

typedef IncidentCreate = Future<void> Function(Map<String, dynamic> body);
typedef IncidentEnqueue = Future<void> Function(SyncOperation operation);

class IncidentSaveResult {
  final bool success;
  final bool savedOffline;
  final String? errorMessage;

  const IncidentSaveResult({
    required this.success,
    this.savedOffline = false,
    this.errorMessage,
  });
}

/// Saves a field incident online or durably under its original owner.
class IncidentSaveService {
  final IncidentCreate _create;
  final bool Function() _isOnline;
  final IncidentEnqueue _enqueue;
  final SyncOwnerScope Function() _owner;

  IncidentSaveService(WidgetRef ref)
      : _create = ref.read(securityApiProvider).createIncident,
        _isOnline = (() => ref.read(isOnlineProvider)),
        _enqueue =
            ((operation) => ref.read(syncQueueProvider).enqueue(operation)),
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
  })  : _create = create,
        _isOnline = isOnline,
        _enqueue = enqueue,
        _owner = owner;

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

    Future<IncidentSaveResult> queueOffline(Object? cause) async {
      try {
        await _enqueue(
          SyncOperation(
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
          ),
        );
        return const IncidentSaveResult(success: true, savedOffline: true);
      } catch (error) {
        return IncidentSaveResult(
          success: false,
          errorMessage:
              error is StateError ? error.message : (cause ?? error).toString(),
        );
      }
    }

    if (!_isOnline()) return queueOffline(null);
    try {
      await _create(payload);
      return const IncidentSaveResult(success: true);
    } on DioException catch (error) {
      if (SyncRetryPolicy.isConnectivityError(error)) {
        return queueOffline(error);
      }
      return IncidentSaveResult(
        success: false,
        errorMessage: error.toString(),
      );
    } catch (error) {
      return IncidentSaveResult(success: false, errorMessage: error.toString());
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
      'Incident saved offline — will sync when connected',
    IncidentSaveResult(success: true) => 'Incident reported',
    _ => 'Failed to report incident: ${result.errorMessage}',
  };
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
}
