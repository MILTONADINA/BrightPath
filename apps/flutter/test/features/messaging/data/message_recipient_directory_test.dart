import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/features/messaging/data/message_recipient_directory.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/providers/new_conversation_providers.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';

class _DirectoryAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: 'user-1',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-08-10T00:00:00Z',
        ),
        roles: ['teacher'],
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

class _DirectoryRepo implements MessagesRepository {
  List<MessageRecipient> recipients = const [];
  Object? error;

  @override
  Future<CappedListResult<MessageRecipient>> availableRecipientsPage() async {
    if (error case final Object value) throw value;
    return CappedListResult(items: recipients, mayBeTruncated: false);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw UnimplementedError('${invocation.memberName} not stubbed');
}

const _ada = MessageRecipient(
  id: 'recipient-1',
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.test',
);

void main() {
  test('recipient directory is isolated by tenant and account', () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final directory = MessageRecipientDirectory(db.messagesDao);
    await directory.store(
      tenantId: 'tenant-1',
      userId: 'user-1',
      recipients: const [_ada],
    );

    expect(
      (await directory.read(tenantId: 'tenant-1', userId: 'user-1'))
          ?.single
          .displayName,
      'Ada Lovelace',
    );
    expect(
      await directory.read(tenantId: 'tenant-1', userId: 'user-2'),
      isNull,
    );
    expect(
      await directory.read(tenantId: 'tenant-2', userId: 'user-1'),
      isNull,
    );
    expect(
      await db.messagesDao.getUnread('tenant-1'),
      isEmpty,
      reason: 'cache metadata must not inflate unread-message counts',
    );
  });

  test('compose provider serves the cached directory after connectivity loss',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final repo = _DirectoryRepo()..recipients = const [_ada];
    final container = ProviderContainer(
      overrides: [
        appDatabaseProvider.overrideWithValue(db),
        authProvider.overrideWith(_DirectoryAuth.new),
        messagesRepositoryProvider.overrideWithValue(repo),
      ],
    );
    addTearDown(container.dispose);

    final live = await container.read(newConversationRecipientsProvider.future);
    expect(live.single.id, 'recipient-1');

    repo.error = DioException(
      requestOptions: RequestOptions(path: '/conversations/available-teachers'),
      type: DioExceptionType.connectionError,
    );
    container.invalidate(newConversationRecipientsProvider);
    final offline =
        await container.read(newConversationRecipientsProvider.future);

    expect(offline.single.id, 'recipient-1');
    expect(offline.single.email, 'ada@example.test');
  });
}
