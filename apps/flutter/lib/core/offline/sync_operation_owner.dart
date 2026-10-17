import 'sync_operation.dart';

/// Preserves ownership captured before an async network attempt.
///
/// A fully attributed operation is already authoritative and survives a later
/// sign-out/account switch. Legacy partial operations may only be completed by
/// the same active user and tenant; cross-owner inference is refused.
SyncOperation stampOperationOwner(
  SyncOperation operation, {
  required String? activeUserId,
  required String? activeTenantId,
}) {
  if (operation.userId.trim().isNotEmpty &&
      operation.tenantId.trim().isNotEmpty) {
    return operation;
  }

  final userId = activeUserId?.trim() ?? '';
  final tenantId = activeTenantId?.trim() ?? '';
  if (userId.isEmpty || tenantId.isEmpty) {
    throw StateError(
      'Your account and school are still loading. Wait a moment before '
      'saving offline.',
    );
  }
  if (operation.userId.isNotEmpty && operation.userId != userId) {
    throw StateError('Offline save belongs to a different account.');
  }
  if (operation.tenantId.isNotEmpty && operation.tenantId != tenantId) {
    throw StateError('Offline save belongs to a different school.');
  }
  return operation.copyWith(userId: userId, tenantId: tenantId);
}
