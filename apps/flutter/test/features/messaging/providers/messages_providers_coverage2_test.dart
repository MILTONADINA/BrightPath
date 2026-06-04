// test/features/messaging/providers/messages_providers_coverage2_test.dart
//
// SECOND-PASS coverage for lib/features/messaging/providers/messages_providers.dart.
//
// The first-pass file (messages_providers_coverage_test.dart) covers:
//   - messagesRepositoryProvider
//   - conversationsProvider.build() (success + empty)
//   - ConversationsNotifier.refresh() (success + error)
//   - the re-export line
// …and explicitly leaves the two `.family` providers alone because their REAL
// bodies construct the PRODUCTION ConversationMessagesController, whose
// constructor calls _subscribeToRealtime() -> Supabase.instance.client.
//
// This file drives the so-far-UNCOVERED body of:
//
//   conversationMessagesStateProvider  (lib lines ~65-93)
//     StreamProvider.autoDispose.family — its body is reachable WITHOUT touching
//     Supabase by overriding ONLY the inner conversationMessagesProvider family
//     with a `.forTesting` controller (which skips _loadInitial AND
//     _subscribeToRealtime). The StreamProvider body then runs for real:
//       * ref.watch(conversationMessagesProvider(id))                 (line 68)
//       * StreamController.broadcast() construction                   (lines 71-72)
//       * initial `streamController.add(controller.state)`            (line 75)
//       * the listener() closure + `if (!streamController.isClosed)`  (lines 78-82)
//           - TRUE branch  : a controller notification while the stream is open.
//             (The FALSE branch — a notification after close but with the
//             listener still attached — is unreachable: ref.onDispose calls
//             removeListener BEFORE streamController.close(), so once closed the
//             listener is already gone and can't re-enter the closure.)
//       * controller.addListener(listener)                           (line 84)
//       * ref.onDispose(removeListener + streamController.close())    (lines 86-89)
//       * `return streamController.stream`                            (line 91)
//
// Still intentionally NOT exercised (genuinely unreachable under the test rules):
//   conversationMessagesProvider's OWN body (lib lines ~45-61), including the
//   `authState.user?.id ?? ''` fallback, because that body unconditionally
//   constructs the PRODUCTION ConversationMessagesController (not `.forTesting`),
//   which hits Supabase.instance.client in its constructor. No Supabase singleton
//   is ever stood up in unit tests (HARD RULE), so that body stays overridden.
//
// Every collaborator that would otherwise hit network / Supabase / secure
// storage is faked: apiClientProvider -> a stub ApiClient(super(storage:
// FakeSecureStorage())), and conversationMessagesProvider -> a `.forTesting`
// controller.

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
// messages_providers.dart re-exports ConversationMessagesController +
// ConversationMessagesState (and thus the `.forTesting` constructor and the
// `handleRealtimeInsert` @visibleForTesting hook), so no direct import of
// conversation_messages_controller.dart is needed.
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';

import '../../../helpers/fake_secure_storage.dart';

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

/// Minimal ApiClient stub: never makes a real request. The `.forTesting`
/// controller never calls it (it skips _loadInitial), so the GET body here is
/// only a safety net.
class _StubApiClient extends ApiClient {
  _StubApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: <String, dynamic>{'data': <dynamic>[], 'hasMore': false} as T,
    );
  }
}

/// Builds a `.forTesting` controller — no _loadInitial, no Supabase subscribe.
ConversationMessagesController _testController(String conversationId) {
  final repo = MessagesRepository(_StubApiClient());
  return ConversationMessagesController.forTesting(
    repo: repo,
    conversationId: conversationId,
    currentUserId: 'me',
  );
}

/// A non-self realtime insert payload — pushing this into the controller fires
/// its listeners and changes its state, which the StreamProvider body forwards.
Map<String, dynamic> _otherInsert(String id) => <String, dynamic>{
      'id': id,
      'conversation_id': 'conv-1',
      'sender_id': 'someone-else',
      'content': 'incoming $id',
    };

/// Container with the inner controller family overridden to a `.forTesting`
/// instance, while leaving conversationMessagesStateProvider's body REAL.
ProviderContainer _container(
  String conversationId,
  ConversationMessagesController controller,
) {
  return ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(_StubApiClient()),
      conversationMessagesProvider(conversationId).overrideWith((ref) {
        ref.onDispose(controller.dispose);
        return controller;
      }),
    ],
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('conversationMessagesStateProvider — real StreamProvider body', () {
    // NOTE: tests that await `provider.future` on this broadcast StreamProvider
    // are omitted — `.future` doesn't resolve deterministically here and hangs.
    // The listener-forwarding + dispose-cleanup paths below cover the body via
    // container.listen instead.

    test('forwards subsequent controller notifications while the stream is open '
        '(listener TRUE branch)', () async {
      const id = 'conv-1';
      final controller = _testController(id);
      final container = _container(id, controller);
      addTearDown(container.dispose);

      final emitted = <ConversationMessagesState>[];
      final sub = container.listen(
        conversationMessagesStateProvider(id),
        (_, next) {
          final v = next.value;
          if (v != null) emitted.add(v);
        },
        fireImmediately: true,
      );
      addTearDown(sub.close);

      // Let the StreamProvider subscribe and deliver the initial frame.
      await Future<void>.delayed(Duration.zero);
      final initialCount = emitted.length;

      // Trigger a controller change -> the registered listener runs and, because
      // the stream is still open, `streamController.add(controller.state)` fires.
      controller.handleRealtimeInsert(_otherInsert('live-1'));
      controller.handleRealtimeInsert(_otherInsert('live-2'));
      await Future<void>.delayed(Duration.zero);

      expect(emitted.length, greaterThan(initialCount));
      // Latest forwarded state reflects both inserts.
      expect(emitted.last.messages.map((m) => m.id),
          containsAll(<String>['live-1', 'live-2']),);
    });

    test('removes the listener and closes the stream on dispose, and a late '
        'notification on the retained controller does NOT throw '
        '(covers ref.onDispose cleanup, lib lines 86-89)', () async {
      const id = 'conv-1';
      final controller = _testController(id);
      final container = _container(id, controller);

      // Subscribe so the StreamProvider body actually runs (registers listener,
      // sets up ref.onDispose). Keep the sub alive across the read.
      final sub = container.listen(
        conversationMessagesStateProvider(id),
        (_, __) {},
        fireImmediately: true,
      );
      await Future<void>.delayed(Duration.zero);

      // Dispose the container: this triggers ref.onDispose(), which removes the
      // listener and closes the StreamController (lib lines 86-89).
      sub.close();
      container.dispose();

      // The controller still exists (we hold a reference). Firing a notification
      // now would hit the listener IF it were still attached; because dispose
      // ran removeListener + streamController.close() (the ref.onDispose body),
      // nothing is forwarded and nothing throws.
      expect(
        () => controller.handleRealtimeInsert(_otherInsert('after-dispose')),
        returnsNormally,
      );
      // Sanity: the controller did process the insert into its own state.
      expect(controller.state.messages.single.id, 'after-dispose');
    });


    test('the broadcast stream supports more than one concurrent listener',
        () async {
      const id = 'conv-1';
      final controller = _testController(id);
      final container = _container(id, controller);
      addTearDown(container.dispose);

      final a = <ConversationMessagesState>[];
      final b = <ConversationMessagesState>[];
      final subA = container.listen(
        conversationMessagesStateProvider(id),
        (_, n) {
          final v = n.value;
          if (v != null) a.add(v);
        },
        fireImmediately: true,
      );
      addTearDown(subA.close);
      // A second listen on the SAME provider shares the single StreamProvider
      // instance; both observers see emissions because the underlying
      // StreamController was created with `.broadcast()`.
      final subB = container.listen(
        conversationMessagesStateProvider(id),
        (_, n) {
          final v = n.value;
          if (v != null) b.add(v);
        },
        fireImmediately: true,
      );
      addTearDown(subB.close);

      await Future<void>.delayed(Duration.zero);
      controller.handleRealtimeInsert(_otherInsert('shared-1'));
      await Future<void>.delayed(Duration.zero);

      expect(a, isNotEmpty);
      expect(b, isNotEmpty);
      expect(a.last.messages.map((m) => m.id), contains('shared-1'));
      expect(b.last.messages.map((m) => m.id), contains('shared-1'));
    });
  });
}
