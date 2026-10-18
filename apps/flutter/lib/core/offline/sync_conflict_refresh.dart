import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'sync_operation.dart';

typedef SyncConflictRefresh = Future<void> Function(SyncOperation operation);

class _RefreshRegistration {
  const _RefreshRegistration(this.tables, this.callback);

  final Set<String> tables;
  final SyncConflictRefresh callback;
}

/// Mounted editors register here when accepting a server-side conflict must
/// reload local widget state before the queued write can safely be discarded.
class SyncConflictRefreshRegistry {
  final Map<Object, _RefreshRegistration> _registrations = {};

  void register({
    required Object owner,
    required Set<String> tables,
    required SyncConflictRefresh callback,
  }) {
    _registrations[owner] = _RefreshRegistration(tables, callback);
  }

  void unregister(Object owner) => _registrations.remove(owner);

  Future<void> refresh(SyncOperation operation) async {
    final callbacks = _registrations.values
        .where((entry) => entry.tables.contains(operation.table))
        .map((entry) => entry.callback)
        .toList(growable: false);
    for (final callback in callbacks) {
      await callback(operation);
    }
  }
}

final syncConflictRefreshRegistryProvider =
    Provider<SyncConflictRefreshRegistry>((ref) {
  return SyncConflictRefreshRegistry();
});
