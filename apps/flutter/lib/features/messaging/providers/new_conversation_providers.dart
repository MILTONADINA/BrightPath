import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:dio/dio.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/native_offline_admission.dart';
import '../../../core/offline/sync_owner_scope.dart';
import '../../../core/offline/sync_retry_policy.dart';
import '../../../core/offline/sync_service.dart';
import '../data/conversation_start_service.dart';
import '../data/message_recipient_directory.dart';
import '../models/message_models.dart';
import 'messages_providers.dart';

class RecipientDirectoryTruncation extends Notifier<bool> {
  @override
  bool build() => false;
  void publish(bool value) => state = value;
}

final recipientDirectoryMayBeTruncatedProvider =
    NotifierProvider<RecipientDirectoryTruncation, bool>(
  RecipientDirectoryTruncation.new,
);

final conversationStartServiceProvider = Provider<ConversationStartService>(
  (ref) => ConversationStartService(
    create: ref.read(messagesRepositoryProvider).createConversation,
    isOnline: () => ref.read(isOnlineProvider),
    // Feature 27 FR-003: refused unless the release profile admits it.
    enqueue: (operation) => ref
        .read(syncQueueProvider)
        .enqueue(ref.read(offlineQueueGateProvider).admit(operation)),
    owner: () {
      final auth = ref.read(authProvider);
      return SyncOwnerScope.require(
        tenantId: auth.tenantId,
        userId: auth.user?.id,
      );
    },
  ),
);

/// Online recipient refresh with an owner-scoped SQLite fallback.
final newConversationRecipientsProvider =
    FutureProvider.autoDispose<List<MessageRecipient>>((ref) async {
  final auth = ref.watch(authProvider);
  final tenantId = auth.tenantId;
  final userId = auth.user?.id;
  final organizationId = auth.organizationId;
  if (auth.status != AuthStatus.authenticated ||
      tenantId == null ||
      userId == null) {
    return const [];
  }
  final directory = MessageRecipientDirectory(
    ref.read(appDatabaseProvider).messagesDao,
  );
  try {
    final page =
        await ref.read(messagesRepositoryProvider).availableRecipientsPage();
    ref
        .read(recipientDirectoryMayBeTruncatedProvider.notifier)
        .publish(page.mayBeTruncated);
    try {
      await directory.store(
        tenantId: tenantId,
        userId: userId,
        recipients: page.items,
        mayBeTruncated: page.mayBeTruncated,
        organizationId: organizationId,
      );
    } catch (error) {
      debugPrint('[Messages] Could not cache recipient directory: $error');
    }
    return page.items;
  } catch (error) {
    if (error is! DioException || !SyncRetryPolicy.isConnectivityError(error)) {
      rethrow;
    }
    final cached = await directory.readSnapshot(
      tenantId: tenantId,
      userId: userId,
      organizationId: organizationId,
    );
    if (cached != null) {
      ref
          .read(recipientDirectoryMayBeTruncatedProvider.notifier)
          .publish(cached.mayBeTruncated);
      return cached.recipients;
    }
    rethrow;
  }
});
