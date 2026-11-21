// ADR-012 F15 on the queue production runs today (the typed-intent release
// gate is disabled, so shipped builds drain the legacy SyncQueue).
//
// A replay rejected with the `access_removed` envelope after the teacher left
// the school must not disappear. Real SyncQueueManager, real
// handleSyncDioFailure and the real attentionList that feeds the
// offline_attention screen; only the HTTP response is fabricated.

import 'package:brightpath/core/offline/intent_status/intent_status_record.dart';
import 'package:brightpath/core/offline/intent_status/intent_status_restore.dart';
import 'package:brightpath/core/offline/sync_attention_state.dart';
import 'package:brightpath/core/offline/sync_dio_failure_helper.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../sync_service_test_helpers.dart';

DioException _accessRemoved(RequestOptions options) => DioException(
      requestOptions: options,
      type: DioExceptionType.badResponse,
      response: Response<Object?>(
        requestOptions: options,
        statusCode: 403,
        headers: Headers.fromMap({
          Headers.contentTypeHeader: [Headers.jsonContentType],
        }),
        data: const {
          'error': {
            'code': 'AUTH.SCOPE.REMOVED',
            'correlation_id': 'c-1',
            'envelope_version': 1,
            'client_transition': 'access_removed',
          },
        },
      ),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'F15 BP-OFFLINE-REPAIR-001 legacy queue: an access_removed rejection '
      'keeps the operation and its work and lists it as needing attention',
      () async {
    final queue = await makeQueue([makeOp(id: 'op-1')]);
    final op = queue.all.single;
    expect(await queue.claim(op.id), isTrue);
    await handleSyncDioFailure(
      queue,
      op,
      _accessRemoved(RequestOptions(path: '/sync/record/grades')),
    );
    final kept = queue.all.single;
    expect(kept.id, 'op-1');
    expect(kept.data, op.data);
    final attention = attentionList(queue.all, maxRetries: 5);
    expect(attention.single.operationId, 'op-1');
    expect(attention.single.preservedWork, op.data);
  });

  test(
      'F15 NOT_PROVEN (legacy queue has no access-removed attention reason: '
      'handleTypedSyncOutcome only touchAttempts, so the item reads as '
      '"other / contact support" in attention and "waiting to sync" in '
      'IntentStatusPanel, and it is offered again on every drain; a new '
      'AttentionReason needs the offline_attention feature UI outside this '
      'slice) — today it is visible but not labelled as an access conflict',
      () async {
    final queue = await makeQueue([makeOp(id: 'op-1')]);
    final op = queue.all.single;
    expect(await queue.claim(op.id), isTrue);
    await handleSyncDioFailure(
      queue,
      op,
      _accessRemoved(RequestOptions(path: '/sync/record/grades')),
    );
    final kept = queue.all.single;
    final item = attentionList(queue.all, maxRetries: 5).single;
    expect(item.reason, AttentionReason.other);
    expect(item.nextAction, AttentionNextAction.contactSupport);
    expect(
      intentStatusRecordFor(kept, coldStart: false).statusKey,
      IntentStatusKey.pending,
    );
  });
}
