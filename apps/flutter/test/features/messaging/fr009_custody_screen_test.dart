// test/features/messaging/fr009_custody_screen_test.dart
//
// FR-009 (BP-OFFLINE-INTENT-001) wiring: the conversation screen shows a local
// save as "saved on this device, not yet sent" — never delivered, read or
// committed — and, after a custody change or restart, reports another
// principal's queued sends as locked with an explicit recovery path. Written,
// not run.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/features/messaging/data/message_custody_recovery.dart';
import 'package:brightpath/features/messaging/providers/message_custody_provider.dart';
import 'package:brightpath/features/messaging/screens/conversation_detail_body.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';

final _en = lookupAppLocalizations(const Locale('en'));

Widget _host({required int retained, required int locked}) => ProviderScope(
      overrides: [
        conversationRetainedIntentsProvider('conv-1')
            .overrideWithValue(retained),
        messageCustodyRecoveryProvider.overrideWithValue(
          MessageCustodyRecovery(
            retainedIntents: retained,
            lockedForeignIntents: locked,
          ),
        ),
      ],
      child: const MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(body: MessageCustodyNotice(conversationId: 'conv-1')),
      ),
    );

SyncOperation _send(String id, {String userId = 'user-a'}) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'entity-$id',
      data: {'conversationId': 'conv-1', 'content': 'hi'},
      tenantId: 'tenant-1',
      userId: userId,
    );

void main() {
  group('FR-009 conversation custody notice', () {
    testWidgets('own local save reads saved-not-sent, never delivered',
        (tester) async {
      await tester.pumpWidget(_host(retained: 1, locked: 0));
      expect(find.text(_en.messageCustodyRetained(1)), findsOneWidget);
      expect(
          find.textContaining(RegExp('[Dd]elivered|[Rr]ead by|[Cc]ommitted')),
          findsNothing,);
      expect(find.text(_en.messageCustodyOpenRepair), findsNothing);
    });

    testWidgets('foreign queued sends are locked with a recovery path',
        (tester) async {
      await tester.pumpWidget(_host(retained: 0, locked: 2));
      expect(find.text(_en.messageCustodyLocked(2)), findsOneWidget);
      expect(find.text(_en.messageCustodyOpenRepair), findsOneWidget);
    });

    testWidgets('nothing queued renders nothing', (tester) async {
      await tester.pumpWidget(_host(retained: 0, locked: 0));
      expect(
          find.byKey(const ValueKey('message-custody-retained')), findsNothing,);
      expect(
          find.byKey(const ValueKey('message-custody-locked')), findsNothing,);
    });
  });

  group('FR-009 custody classification', () {
    test('after a custody change the prior owner intent is locked, kept', () {
      final ops = [_send('a1'), _send('b1', userId: 'user-b')];
      final recovery = messageCustodyRecovery(
        operations: ops,
        tenantId: 'tenant-1',
        userId: 'user-b',
      );
      expect(recovery.retainedIntents, 1);
      expect(recovery.lockedForeignIntents, 1);
      expect(recovery.requiresRecovery, isTrue);
      expect(ops, hasLength(2), reason: 'classification never purges');
    });

    test('a signed-out session locks every queued send (fail closed)', () {
      final recovery = messageCustodyRecovery(
        operations: [_send('a1')],
        tenantId: '',
        userId: '',
      );
      expect(recovery.retainedIntents, 0);
      expect(recovery.lockedForeignIntents, 1);
    });
  });
}
