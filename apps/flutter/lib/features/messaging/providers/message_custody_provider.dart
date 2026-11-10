import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/sync_service.dart' show syncQueueProvider;
import '../data/message_custody_recovery.dart';

/// FR-009: explicit custody state for chat intents queued on this device.
/// Foreign-owner intents are reported as locked, never displayed or drained.
final messageCustodyRecoveryProvider = Provider<MessageCustodyRecovery>((ref) {
  final authState = ref.watch(authProvider);
  return messageCustodyRecovery(
    operations: ref.read(syncQueueProvider).all,
    tenantId: authState.tenantId ?? '',
    userId: authState.user?.id ?? '',
  );
});
