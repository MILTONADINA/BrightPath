import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart'
    show syncQueueProvider;
import '../../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;
import '../../../helpers/fake_secure_storage.dart';
import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/screens/conversation_detail_screen.dart';
import 'package:brightpath/features/messaging/screens/conversation_detail_body.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/widgets/message_input.dart';
import 'package:brightpath/core/auth/auth_service.dart';

// ---------------------------------------------------------------------------
// Stubs
// ---------------------------------------------------------------------------

final _now = DateTime.now();

class _StubAuthNotifier extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['teacher'],
      );
}

Message _makeMessage(String id, String content) => Message(
      id: id,
      conversationId: 'conv-1',
      sender: const MessageSender(id: 'user-other', displayName: 'Bob'),
      content: content,
      createdAt: _now,
    );

/// Configurable stub controller using the test-only constructor — no Supabase,
/// no API calls. Records calls and can be made to throw to drive the screen's
/// error / snackbar branches.
class _StubController extends ConversationMessagesController {
  final ConversationMessagesState _stubState;
  final bool throwOnSend;
  final Future<void>? sendGate;

  int sendCount = 0;
  int loadMoreCount = 0;
  int markAsReadCount = 0;
  final List<String> sentContents = [];
  final List<String?> sentContentTypes = [];
  final List<String?> sentAttachmentUrls = [];

  _StubController(
    MessagesRepository repo,
    String conversationId,
    this._stubState, {
    this.throwOnSend = false,
    this.sendGate,
  }) : super.forTesting(
          repo: repo,
          conversationId: conversationId,
          currentUserId: 'user-self',
        );

  @override
  ConversationMessagesState get state => _stubState;

  @override
  Future<void> markAsRead() async {
    markAsReadCount++;
  }

  @override
  Future<void> loadMore() async {
    loadMoreCount++;
  }

  @override
  Future<void> sendMessage(
    String content, {
    String contentType = 'text',
    String? attachmentFileId,
    String? replyToId,
  }) async {
    sendCount++;
    sentContents.add(content);
    sentContentTypes.add(contentType);
    sentAttachmentUrls.add(attachmentFileId);
    if (sendGate != null) await sendGate;
    if (throwOnSend) {
      throw Exception('send failed');
    }
  }

  @override
  void dispose() {}
}

/// Holds the stub controller so tests can read recorded calls after pumping.
class _Harness {
  late _StubController controller;
}

Widget _buildScreen(
  _Harness harness, {
  String conversationId = 'conv-1',
  bool embedded = false,
  List<Message> messages = const [],
  bool isLoading = false,
  Object? error,
  bool hasMore = false,
  bool throwOnSend = false,
  Future<void>? sendGate,
}) {
  final state = ConversationMessagesState(
    messages: messages,
    isLoading: isLoading,
    hasMore: hasMore,
    error: error,
  );

  return ProviderScope(
    overrides: [
      syncQueueProvider.overrideWith((ref) {
        final queue = SyncQueueManager(
          storage: FakeSecureStorage(),
          lock: InMemorySyncQueueLock(),
        );
        ref.onDispose(queue.dispose);
        return queue;
      }),
      authProvider.overrideWith(() => _StubAuthNotifier()),
      conversationMessagesStateProvider(conversationId)
          .overrideWith((ref) => Stream.value(state)),
      conversationMessagesProvider(conversationId).overrideWith((ref) {
        final repo = ref.read(messagesRepositoryProvider);
        final ctrl = _StubController(
          repo,
          conversationId,
          state,
          throwOnSend: throwOnSend,
          sendGate: sendGate,
        );
        harness.controller = ctrl;
        ref.onDispose(() => ctrl.dispose());
        return ctrl;
      }),
    ],
    child: MaterialApp(
      home: embedded
          ? Scaffold(
              body: ConversationDetailScreen(
                conversationId: conversationId,
                embedded: embedded,
              ),
            )
          : ConversationDetailScreen(
              conversationId: conversationId,
              embedded: embedded,
            ),
    ),
  );
}

ConversationDetailBody _body(WidgetTester tester) =>
    tester.widget<ConversationDetailBody>(find.byType(ConversationDetailBody));

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

void main() {
  group('ConversationDetailScreen — markAsRead on init', () {
    testWidgets('calls markAsRead after first frame', (tester) async {
      final harness = _Harness();
      await tester.pumpWidget(
        _buildScreen(harness, messages: [_makeMessage('m1', 'hi')]),
      );
      // post-frame callback fires markAsRead
      await tester.pump();
      expect(harness.controller.markAsReadCount, greaterThanOrEqualTo(1));
    });
  });

  group('ConversationDetailScreen — send message (success)', () {
    testWidgets('empty / whitespace text does NOT trigger send',
        (tester) async {
      final harness = _Harness();
      await tester.pumpWidget(_buildScreen(harness));
      await tester.pump();

      // Leave the field empty, tap send.
      await tester.tap(find.byIcon(Icons.send));
      await tester.pump();
      expect(harness.controller.sendCount, 0);

      // Whitespace only — trimmed to empty, still no send.
      await tester.enterText(find.byType(TextField).last, '   ');
      await tester.tap(find.byIcon(Icons.send));
      await tester.pump();
      expect(harness.controller.sendCount, 0);
    });

    testWidgets('typed text triggers sendMessage and clears the field',
        (tester) async {
      final harness = _Harness();
      await tester.pumpWidget(_buildScreen(harness));
      await tester.pump();

      await tester.enterText(find.byType(TextField).last, 'Hello there');
      await tester.tap(find.byIcon(Icons.send));
      await tester.pumpAndSettle();

      expect(harness.controller.sendCount, 1);
      expect(harness.controller.sentContents.single, 'Hello there');
      expect(harness.controller.sentContentTypes.single, 'text');
      // field cleared after send
      expect(find.text('Hello there'), findsNothing);
    });

    testWidgets('a newer draft is not cleared by an older send completing',
        (tester) async {
      final gate = Completer<void>();
      final harness = _Harness();
      await tester.pumpWidget(_buildScreen(harness, sendGate: gate.future));
      await tester.pump();

      final input = find.byType(TextField).last;
      await tester.enterText(input, 'first submission');
      await tester.tap(find.byIcon(Icons.send));
      await tester.pump();
      await tester.enterText(input, 'newer unsent draft');
      gate.complete();
      await tester.pumpAndSettle();

      expect(harness.controller.sentContents, ['first submission']);
      expect(find.text('newer unsent draft'), findsOneWidget);
    });
  });

  group('ConversationDetailScreen — send message (error)', () {
    testWidgets('shows failure SnackBar when sendMessage throws',
        (tester) async {
      final harness = _Harness();
      await tester.pumpWidget(_buildScreen(harness, throwOnSend: true));
      await tester.pump();

      await tester.enterText(find.byType(TextField).last, 'will fail');
      await tester.tap(find.byIcon(Icons.send));
      await tester.pump(); // start async send
      await tester.pump(); // catch + showSnackBar
      await tester.pump(const Duration(milliseconds: 100));

      expect(harness.controller.sendCount, 1);
      expect(
        find.text('Could not send the message. Keep your draft and try again.'),
        findsOneWidget,
      );
      expect(find.textContaining('send failed'), findsNothing);
      expect(
        find.text('will fail'),
        findsOneWidget,
        reason: 'a rejected send must leave the draft recoverable',
      );
    });
  });

  group('ConversationDetailScreen — attachment picker', () {
    testWidgets('tapping attach toggles the AttachmentPanel into view',
        (tester) async {
      tester.view.physicalSize = const Size(1200, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final harness = _Harness();
      await tester.pumpWidget(_buildScreen(harness));
      await tester.pump();

      // Initially not showing.
      expect(find.byType(AttachmentPanel), findsNothing);
      expect(_body(tester).showAttachmentPicker, isFalse);

      // Tap the attach icon to open.
      await tester.tap(find.byIcon(Icons.attach_file));
      await tester.pump();
      expect(_body(tester).showAttachmentPicker, isTrue);
      expect(find.byType(AttachmentPanel), findsOneWidget);

      // Tap close icon to dismiss.
      await tester.tap(find.byIcon(Icons.close));
      await tester.pump();
      expect(_body(tester).showAttachmentPicker, isFalse);
    });
  });

  group('ConversationDetailScreen — image upload callback', () {
    testWidgets('onImageUploaded does not duplicate the reconciled message',
        (tester) async {
      final harness = _Harness();
      await tester.pumpWidget(_buildScreen(harness));
      await tester.pump();

      await tester.tap(find.byIcon(Icons.attach_file));
      await tester.pump();
      expect(_body(tester).showAttachmentPicker, isTrue);

      // FileUploadService has already reconciled the durable message before
      // this presentation callback runs.
      _body(tester).onImageUploaded('https://cdn.example/img.png');
      await tester.pumpAndSettle();

      expect(harness.controller.sendCount, 0);
      expect(_body(tester).showAttachmentPicker, isFalse);
    });
  });

  group('ConversationDetailScreen — retry callback', () {
    testWidgets('error state renders Retry and onRetry is wired',
        (tester) async {
      final harness = _Harness();
      await tester.pumpWidget(
        _buildScreen(harness, error: 'boom', messages: const []),
      );
      await tester.pump();

      // MessageList shows the error + Retry button when error != null and empty.
      expect(find.text('Retry'), findsOneWidget);

      // onRetry just invalidates the provider; tapping must not throw.
      await tester.tap(find.text('Retry'));
      await tester.pump();
      expect(find.byType(ConversationDetailScreen), findsOneWidget);
    });
  });

  group('ConversationDetailScreen — embedded body', () {
    testWidgets('embedded mode returns body without a Scaffold/AppBar',
        (tester) async {
      final harness = _Harness();
      await tester.pumpWidget(
        _buildScreen(
          harness,
          embedded: true,
          messages: [
            _makeMessage('m1', 'embedded msg'),
          ],
        ),
      );
      await tester.pump();

      expect(find.byType(AppBar), findsNothing);
      expect(find.byType(ConversationDetailBody), findsOneWidget);
      // header text rendered by the embedded body
      expect(find.text('Conversation'), findsOneWidget);
    });
  });
}
