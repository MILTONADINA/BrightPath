import 'package:brightpath/core/api/error_envelope_contract.dart';
import 'package:brightpath/core/offline/lost_response_identity.dart';
import 'package:brightpath/core/offline/sync_attention_state.dart';
import 'package:brightpath/core/offline/sync_dio_failure_helper.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/offline_attention/intent_status_resolver.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'attention_test_helpers.dart';

/// FR-009: an indeterminate outcome keeps the same intent id and request key,
/// persists the server-issued effect set and reconciliation id beside the op,
/// and only the status read by intent resolves it. A disabled-operation
/// answer keeps waiting and never marks the op succeeded.
void main() {
  late IntentIdentityStore store;

  setUp(() {
    store = IntentIdentityStore(storage: FakeSecureStorage());
    IntentIdentityStore.instance = store;
  });

  DioException indeterminate() => httpFailure(
    409,
    envelope('IDEMPOTENCY.OUTCOME.INDETERMINATE', 'check_result'),
  );

  test('the indeterminate branch holds the op with its own identity', () async {
    final queue = await attentionQueue([attentionOp(id: 'intent-1')]);
    await handleSyncDioFailure(queue, queue.all.single, indeterminate());

    final held = queue.all.single;
    expect(held.id, 'intent-1', reason: 'the request key is never rotated');
    expect(held.status, SyncStatus.failed);
    expect(held.lastError, attentionMarkerIndeterminate);
    final identity = await store.read('intent-1');
    expect(identity!.intentId, 'intent-1');
    expect(identity.idempotencyKey, 'intent-1');

    expect(await queue.requeueFailed(), 0, reason: 'no generic resend');
  });

  test('a disabled-operation answer keeps waiting, never succeeded', () async {
    final queue = await attentionQueue([attentionOp(id: 'intent-2')]);
    await handleSyncDioFailure(queue, queue.all.single, indeterminate());
    final paths = <String>[];

    final result = await resolveIntentByStatusRead(
      get: (path, query) async {
        paths.add(path);
        expect(query['organization_id'], 'org-1');
        throw httpFailure(
          404,
          envelope('RELEASE.OPERATION.DISABLED', 'not_available_for_school'),
          path: path,
        );
      },
      queue: queue,
      op: queue.all.single,
      organizationId: 'org-1',
    );

    expect(result, IntentStatusResult.operationNotAvailable);
    expect(paths, ['/sync/native-offline/intents/intent-2']);
    expect(queue.all.single.lastError, attentionMarkerIndeterminate);
    expect(queue.all.single.status, SyncStatus.failed);
  });

  test('no school scope sends nothing', () async {
    final queue = await attentionQueue([attentionOp(id: 'intent-3')]);
    var calls = 0;
    final result = await resolveIntentByStatusRead(
      get: (_, __) async => calls++,
      queue: queue,
      op: queue.all.single,
      organizationId: null,
    );
    expect(result, IntentStatusResult.unavailable);
    expect(calls, 0);
  });

  test('a changed reconciliation identity is refused', () async {
    final queue = await attentionQueue([attentionOp(id: 'intent-4')]);
    await store.write(
      const IntentIdentity(
        intentId: 'intent-4',
        idempotencyKey: 'intent-4',
        reconciliationId: 'rec-original',
      ),
    );
    final result = await resolveIntentByStatusRead(
      get: (_, __) async => {
        'intent_id': 'intent-4',
        'state': 'committed',
        'effect_ids': ['e1'],
        'reconciliation_id': 'rec-other',
      },
      queue: queue,
      op: queue.all.single,
      organizationId: 'org-1',
    );
    expect(result, IntentStatusResult.unavailable);
    expect(queue.all, hasLength(1), reason: 'never marked succeeded');
  });

  test('a new request key is prohibited for an existing intent', () {
    final identity = identityForQueuedOperation(attentionOp(id: 'intent-5'));
    expect(
      () => assertNoNewRequestKey(identity, 'fresh-key'),
      throwsStateError,
    );
    final plan = retryPlanAfterLostResponse(
      identity,
      const ErrorOutcome(
        kind: ErrorOutcomeKind.lostResponse,
        transition: ClientTransition.checkResult,
      ),
      providerBacked: false,
    );
    expect(plan.mintsNewRequestKey, isFalse);
    expect(plan.mode, LostResponseRetryMode.readStatus);
  });
}
