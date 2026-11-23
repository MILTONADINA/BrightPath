// INV-CONTRACT-014 — falsifier "persisting a future security timestamp with
// neither trusted-clock correction nor an edit path".
//
// A patrol round records the on-device instant as `round_time`. If the device
// clock runs ahead, the canonical replay route refuses it with
// `SYNC.ROUND_TIME_AHEAD` and the server's own instant in
// `corrected_round_time`. The queued work must be corrected and stay
// replayable — never acknowledged as saved and then dropped or terminally
// failed, and never replayed with the rejected instant.

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/offline/sync_dio_failure_helper.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/security/screens/round_intent_save.dart';

import '../../core/offline/sync_service_test_helpers.dart';

const _futureRoundTime = '2026-11-12T23:30:00.000Z';
const _serverRoundTime = '2026-11-12T09:30:00.000Z';

DioException _roundTimeAhead(RequestOptions options, String corrected) =>
    DioException(
      requestOptions: options,
      type: DioExceptionType.badResponse,
      response: Response<Object?>(
        requestOptions: options,
        statusCode: 400,
        headers: Headers.fromMap({
          Headers.contentTypeHeader: [Headers.jsonContentType],
        }),
        data: {
          'error': {
            'code': 'SYNC.ROUND_TIME_AHEAD',
            'corrected_round_time': corrected,
          },
        },
      ),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('the intent payload carries the on-device instant as ISO-8601 UTC', () {
    final payload = roundIntentPayload(
      checkpoint: 'Gate A',
      occurredAt: DateTime.utc(2026, 11, 12, 9, 30),
    );
    expect(payload['round_time'], '2026-11-12T09:30:00.000Z');
    expect(DateTime.parse(payload['round_time']! as String).isUtc, isTrue);
  });

  test('a future round_time is corrected by the server, not lost or failed',
      () async {
    final op = SyncOperation(
      id: 'round-1',
      type: SyncOperationType.create,
      table: 'security_rounds',
      entityId: 'round-1',
      data: {'checkpoint': 'Gate A', 'round_time': _futureRoundTime},
      tenantId: 'tenant-1',
    );
    final queue = await makeQueue([op]);
    expect(await queue.claim(op.id), isTrue);

    final stopDrain = await handleSyncDioFailure(
      queue,
      queue.all.single,
      _roundTimeAhead(
        RequestOptions(path: '/sync/record/security_rounds'),
        _serverRoundTime,
      ),
    );

    final corrected = queue.all.single;
    expect(corrected.data['round_time'], _serverRoundTime);
    expect(corrected.data['checkpoint'], 'Gate A');
    // Replayable: back to pending with the retry budget untouched.
    expect(corrected.status, SyncStatus.pending);
    expect(corrected.retries, 0);
    expect(corrected.lastError, 'device clock corrected by server');
    // This op alone cannot be the reason to stop the drain.
    expect(stopDrain, isFalse);
  });
}
