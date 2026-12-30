// test/features/messaging/screens/messages_screen_test_helpers.dart
//
// Shared stubs and helpers for MessagesScreen split tests.

import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:brightpath/features/messaging/screens/messages_screen.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/core/auth/auth_service.dart';

final _now = DateTime.now();

class StubAuthNotifier extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['teacher'],
      );
}

class StubConversationsNotifier extends ConversationsNotifier {
  final AsyncValue<List<Conversation>> _value;
  StubConversationsNotifier(this._value);

  @override
  Future<List<Conversation>> build() {
    return _value.when(
      data: (d) => Future.value(d),
      loading: () => Future.value(<Conversation>[]),
      error: (e, _) => Future.error(e),
    );
  }
}

/// Never resolves — keeps state as AsyncLoading for spinner tests.
class NeverConversationsNotifier extends ConversationsNotifier {
  @override
  Future<List<Conversation>> build() => Completer<List<Conversation>>().future;
}

Conversation makeConv(String id, {String title = 'Chat'}) => Conversation(
      id: id,
      title: title,
      createdAt: _now,
    );

Widget buildScreen({
  AsyncValue<List<Conversation>> conversations =
      const AsyncValue.data([]),
}) {
  return ProviderScope(
    overrides: [
      authProvider.overrideWith(() => StubAuthNotifier()),
      conversationsProvider.overrideWith(
        () => StubConversationsNotifier(conversations),
      ),
    ],
    child: const MaterialApp(
      home: MessagesScreen(),
    ),
  );
}
