import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/api/api_client.dart';
import '../../../core/offline/sync_queue.dart' show SyncOperation;
import '../../security/data/security_api.dart';
import '../../transport/data/transport_api.dart';
import '../providers/messages_providers.dart' show messagesRepositoryProvider;
import 'message_replay_dispatch.dart';

/// Replays a queued `messages` [SyncOperation] by re-running the real
/// `POST /messages` send. Injected into the sync drain (typedef-DI) so the
/// generic `/sync/record/messages` path — which the backend's
/// `ALLOWED_SYNC_TABLES` intentionally EXCLUDES (R4-05 sibling) — never handles
/// chat messages. Mirrors [FileUploadReplay]. Throws on failure so the drain
/// retries (transient) / dead-letters (exhausted) like any other op.
///
/// Idempotent: the resend carries the SAME `clientMessageId`, which the backend
/// dedupes — so a retry after a partially-applied send never double-posts.
typedef MessageReplay = Future<void> Function(SyncOperation op);

/// Build a [MessageReplay] bound to the messaging repository. Reads the
/// self-describing `op.data` (the exact fields the controller stamped when
/// queueing the offline send) and re-issues the send.
MessageReplay buildMessageReplay(Ref ref) {
  return (SyncOperation op) async {
    final repo = ref.read(messagesRepositoryProvider);
    await replayMessageChannelOperation(
      repo,
      op,
      createIncident: (body) =>
          SecurityApi(ref.read(apiClientProvider)).createIncident(body),
      transportCapture: (queued) =>
          TransportApi(ref.read(apiClientProvider)).send(queued),
    );
  };
}

/// Provides the [MessageReplay] wired into the [SyncService] provider, mirroring
/// `fileUploadServiceProvider.replayQueued`.
final messageReplayProvider = Provider<MessageReplay>((ref) {
  return buildMessageReplay(ref);
});
