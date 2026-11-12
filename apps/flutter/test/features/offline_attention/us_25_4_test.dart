import 'package:brightpath/core/offline/lost_response_identity.dart';
import 'package:brightpath/core/offline/sync_dio_failure_helper.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/offline_attention/intent_status_resolver.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'attention_test_helpers.dart';

/// US-25.4 / BP-BLUEPRINT-0390-AC-001: the effect succeeds while the response
/// is lost; acting again keeps the same intent, effect and reconciliation
/// identity, mints no new request key, and the authenticated status read is
/// what resolves the outcome.
void main() {
  test('journey: BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost', () async {
    final store = IntentIdentityStore(storage: FakeSecureStorage());
    IntentIdentityStore.instance = store;
    final queue = await attentionQueue([
      attentionOp(id: 'lost-1', table: 'grades'),
    ]);
    final lost = httpFailure(
      409,
      envelope('IDEMPOTENCY.OUTCOME.INDETERMINATE', 'check_result'),
    );

    // The response is lost twice; the retry loop acts again each time.
    await handleSyncDioFailure(queue, queue.all.single, lost);
    await handleSyncDioFailure(queue, queue.all.single, lost);
    expect(queue.all.single.id, 'lost-1');
    final before = await store.read('lost-1');

    // First status read: the server holds the intent, not yet final.
    final waiting = await resolveIntentByStatusRead(
      get: (_, __) async => {
        'success': true,
        'data': {
          'intent_id': 'lost-1',
          'state': 'received',
          'effect_ids': ['effect-a'],
          'reconciliation_id': 'rec-1',
        },
      },
      queue: queue,
      op: queue.all.single,
      organizationId: 'org-1',
    );
    expect(waiting, IntentStatusResult.stillWaiting);
    final mid = await store.read('lost-1');
    expect(mid!.intentId, before!.intentId);
    expect(mid.idempotencyKey, before.idempotencyKey);
    expect(mid.reconciliationId, 'rec-1');
    expect(mid.effectIds, ['effect-a']);
    expect(queue.all.single.id, 'lost-1', reason: 'no new request key');

    // Second status read: committed with the same reconciliation identity.
    final resolved = await resolveIntentByStatusRead(
      get: (_, __) async => {
        'intent_id': 'lost-1',
        'state': 'committed',
        'effect_ids': ['effect-a'],
        'reconciliation_id': 'rec-1',
      },
      queue: queue,
      op: queue.all.single,
      organizationId: 'org-1',
    );
    expect(resolved, IntentStatusResult.resolved);
    expect(
      queue.all.where((op) => op.status != SyncStatus.committed),
      isEmpty,
      reason: 'resolved by the status read, not by a resend',
    );
  });
}
