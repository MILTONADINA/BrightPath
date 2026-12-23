import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/pending_read_model.dart';
import '../../../core/offline/sync_owner_scope.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_read_model_handoff.dart';
import '../../../core/offline/sync_replay_actions.dart';
import '../../../core/offline/sync_service.dart';
import '../data/transport_api.dart';
import '../data/transport_capture_service.dart';
import '../models/transport_manifest.dart';

final transportApiProvider = Provider<TransportApi>(
  (ref) => TransportApi(ref.read(apiClientProvider)),
);

final transportTodayTripsProvider =
    FutureProvider.autoDispose<List<TransportTodayTrip>>(
      (ref) => ref.read(transportApiProvider).fetchTodayTrips(),
    );

bool _isTransportCapture(SyncOperation operation) =>
    operation.table == 'messages' &&
    transportOfflineActions.contains(operation.data[offlineActionKey]);

/// The manifest is only ever the operator's own trip (bounded preload). A
/// successful read is authoritative, so captures for this trip that the server
/// already committed leave the device's pending list.
final transportManifestProvider = FutureProvider.autoDispose
    .family<TransportManifest, String>((ref, tripId) async {
      final manifest = await ref
          .read(transportApiProvider)
          .fetchManifest(tripId);
      await acknowledgeCommittedWhere(
        ref.read(syncQueueProvider),
        (operation) =>
            _isTransportCapture(operation) &&
            operation.data['trip_id'] == tripId,
      );
      return manifest;
    });

/// Captures held on this device and not yet confirmed by the server, for the
/// signed-in owner only. They are shown as "saved on this device", never as a
/// custody change.
final transportQueuedCapturesProvider =
    Provider.autoDispose<List<Map<String, dynamic>>>((ref) {
      ref.watch(syncStateProvider);
      final auth = ref.read(authProvider);
      return [
        for (final operation in ownedQueuedCreates(
          ref.read(syncQueueProvider),
          table: 'messages',
          tenantId: auth.tenantId,
          userId: auth.user?.id,
        ))
          if (operation.status != SyncStatus.committed &&
              _isTransportCapture(operation))
            operation.data,
      ];
    });

final transportCaptureServiceProvider = Provider<TransportCaptureService>(
  (ref) => TransportCaptureService(
    send: ref.read(transportApiProvider).send,
    isOnline: () => ref.read(isOnlineProvider),
    enqueue: (operation) => ref.read(syncQueueProvider).enqueue(operation),
    complete: (id) => ref.read(syncQueueProvider).markCompleted(id),
    commit: (id) => ref.read(syncQueueProvider).markCommitted(id),
    owner: () {
      final auth = ref.read(authProvider);
      return SyncOwnerScope.require(
        tenantId: auth.tenantId,
        userId: auth.user?.id,
      );
    },
  ),
);
