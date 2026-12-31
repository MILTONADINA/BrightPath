part of 'sync_operation.dart';

/// FR-032: the server deletes a record only against its exact stored version,
/// so the stored base travels as `_base_updated_at` in the query. A row stored
/// without one is sent bare, refused, and held for review with the server's
/// version.
extension SyncOperationBaseQuery on SyncOperation {
  String get baseQuery {
    final base = data['_base_updated_at'];
    if (base is! String) return '';
    return '?_base_updated_at=${Uri.encodeQueryComponent(base)}';
  }
}
