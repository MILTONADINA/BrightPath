import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/services/file_upload_reconciler.dart';
import 'package:brightpath/core/services/file_upload_models.dart';

import '../../helpers/fake_secure_storage.dart';

/// R74 — when an offline-composed attachment upload is replayed on reconnect,
/// the server `fileUrl` MUST be written back into the originating entity
/// (chat message / avatar). Before the fix it was thrown away, orphaning the
/// attachment at the dead local path. [FileUploadReconciler] is the write-back.

/// Records every POST/PATCH with its path + body so we can assert the server
/// fileUrl actually lands on the right endpoint.
class _RecordingApiClient extends ApiClient {
  final List<({String method, String path, dynamic data})> calls = [];

  _RecordingApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
    calls.add((method: 'POST', path: path, data: data));
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> patch<T>(String path, {dynamic data}) async {
    calls.add((method: 'PATCH', path: path, data: data));
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

void main() {
  const result = UploadResult(
    fileUrl: 'https://cdn.example.com/served/abc.jpg',
    fileId: 'file-abc',
  );

  group('FileUploadReconciler — chat image', () {
    test(
        'INV-AUTHZ-030: sends the deferred message with the opaque attachmentFileId — never a URL',
        () async {
      final api = _RecordingApiClient();
      final reconciler = FileUploadReconciler(api);

      await reconciler.reconcile({
        'filePath': '/cache/img.jpg',
        'context': 'message',
        'conversationId': 'conv-1',
        'clientMessageId': 'user-1_1700',
        'content': '',
      }, result,);

      expect(api.calls, hasLength(1));
      final call = api.calls.single;
      expect(call.method, 'POST');
      expect(call.path, '/messages');
      final body = call.data as Map<String, dynamic>;
      // The opaque file id — not a bearer URL or the dead local path — is
      // what the backend resolves into a USABLE sender-owned attachment.
      expect(body['attachmentFileId'], result.fileId);
      expect(body.containsKey('attachmentUrl'), isFalse);
      expect(body.values, isNot(contains(result.fileUrl)));
      expect(
        body.values.whereType<String>().any((v) => v.contains('/cache/')),
        isFalse,
      );
      expect(body['conversationId'], 'conv-1');
      expect(body['clientMessageId'], 'user-1_1700');
      expect(body['contentType'], 'image');
    });

    test('chat_image alias resolves to the same /messages write-back', () async {
      final api = _RecordingApiClient();
      await FileUploadReconciler(api).reconcile({
        'context': 'chat_image',
        'conversationId': 'conv-9',
        'clientMessageId': 'user-9_42',
      }, result,);

      expect(api.calls.single.path, '/messages');
      expect(
        (api.calls.single.data as Map)['attachmentFileId'],
        result.fileId,
      );
      expect(
        (api.calls.single.data as Map).containsKey('attachmentUrl'),
        isFalse,
      );
    });

    test('forwards replyToId when present', () async {
      final api = _RecordingApiClient();
      await FileUploadReconciler(api).reconcile({
        'context': 'message',
        'conversationId': 'c',
        'clientMessageId': 'm',
        'replyToId': 'reply-7',
      }, result,);
      expect((api.calls.single.data as Map)['replyToId'], 'reply-7');
    });

    test('is idempotent by clientMessageId — a re-run sends the SAME id', () async {
      final api = _RecordingApiClient();
      final reconciler = FileUploadReconciler(api);
      final opData = {
        'context': 'message',
        'conversationId': 'conv-1',
        'clientMessageId': 'stable-id-123',
      };

      // Simulate a replay that succeeds, then a retry of the same op.
      await reconciler.reconcile(opData, result);
      await reconciler.reconcile(opData, result);

      expect(api.calls, hasLength(2));
      // Both carry the identical clientMessageId → backend dedupes to one row.
      expect(
        api.calls.map((c) => (c.data as Map)['clientMessageId']).toSet(),
        {'stable-id-123'},
      );
    });

    test(
        'a missing conversationId/clientMessageId is non-retryable (dead-letter), '
        'NOT a silent drop of the server URL', () async {
      final api = _RecordingApiClient();
      final reconciler = FileUploadReconciler(api);

      await expectLater(
        reconciler.reconcile({'context': 'message'}, result),
        throwsA(isA<FileUploadReconcileException>()),
      );
      // FileUploadReconcileException is a non-retryable upload error, so the
      // sync drain dead-letters the op (banner shows it) rather than dropping it.
      expect(
        () => throw const FileUploadReconcileException('x'),
        throwsA(isA<FileUploadNonRetryableException>()),
      );
      expect(api.calls, isEmpty); // never POSTed an orphaned message
    });
  });

  group('FileUploadReconciler — avatar', () {
    test('PATCHes /users/me/profile with the server avatar url', () async {
      final api = _RecordingApiClient();
      await FileUploadReconciler(api).reconcile(
        {'context': 'profile'},
        result,
      );

      expect(api.calls, hasLength(1));
      expect(api.calls.single.method, 'PATCH');
      expect(api.calls.single.path, '/users/me/profile');
      final body = api.calls.single.data as Map;
      // Must use the snake_case key UpdateProfileDto whitelists. The backend
      // ValidationPipe runs forbidNonWhitelisted, so camelCase `avatarUrl`
      // would 400 and the offline-chosen avatar would never land (R74).
      expect(body['avatar_url'], result.fileUrl);
      expect(body.containsKey('avatarUrl'), isFalse);
    });

    test('avatar alias resolves to the same /users/me/profile write-back',
        () async {
      final api = _RecordingApiClient();
      await FileUploadReconciler(api).reconcile({'context': 'avatar'}, result);
      expect(api.calls.single.path, '/users/me/profile');
    });
  });

  group('FileUploadReconciler — unknown context', () {
    test('is a no-op for contexts with no local entity to reconcile', () async {
      final api = _RecordingApiClient();
      await FileUploadReconciler(api).reconcile(
        {'context': 'assignment'},
        result,
      );
      expect(api.calls, isEmpty);
    });

    test('null context is a no-op', () async {
      final api = _RecordingApiClient();
      await FileUploadReconciler(api).reconcile(const {}, result);
      expect(api.calls, isEmpty);
    });
  });
}
