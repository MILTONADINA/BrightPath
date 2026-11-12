// US-57.2: field records (security rounds, clinic visits) are retained as one
// typed intent that keeps its identity through restart; arbitrary table names
// and generic envelope members are refused before any saved UI.

import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_refusal.dart';
import 'package:brightpath/features/clinic/screens/clinic_visit_save_service.dart';
import 'package:brightpath/features/security/screens/round_save_service.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../core/offline/intent/intent_test_support.dart';

const _roundId = '88888888-8888-4888-8888-888888888888';
const _visitId = '99999999-9999-4999-8999-999999999999';

IntentSaveContext _context(Harness h, {bool online = false}) =>
    IntentSaveContext(
      partition: () => h.active,
      author: h.author,
      sendNow: h.dispatcher.sendNow,
      isOnline: () => online,
    );

Future<IntentRefusal?> _refusal(Future<Object?> Function() run) async {
  try {
    await run();
    return null;
  } on IntentRefusal catch (refusal) {
    return refusal;
  }
}

void main() {
  test('a round intent keeps its identity across a restart', () async {
    final file = tempDbFile();
    final first = Harness(db: fileDb(file));
    final saved = await RoundSaveService.withDeps(
      intents: _context(first),
      newRoundId: () => _roundId,
    ).saveRound(checkpoint: 'North Fence', status: 'clear');
    expect(saved.success, isTrue);
    expect(saved.savedOffline, isTrue);
    final before = (await first.store.load(partitionA)).intents.single;
    await first.db.close();

    final second = Harness(db: fileDb(file));
    final after = (await second.store.load(partitionA)).intents.single;
    expect(after.intentId, before.intentId);
    expect(after.idempotencyKey, before.idempotencyKey);
    expect(after.semanticDigest, before.semanticDigest);
    expect(after.sequence, before.sequence);
    expect(after.recordId, _roundId);
    expect(after.operation.wireId, 'security_rounds.upsert');
    expect(after.state, IntentState.queued);
    expect(
      (await second.db.select(second.db.syncOperations).get()),
      isEmpty,
    );
    await second.db.close();
  });

  test('a clinic correction keeps its base version across a restart', () async {
    final file = tempDbFile();
    final first = Harness(db: fileDb(file));
    final saved = await ClinicVisitSaveService.withDeps(
      apiPost: (_, __) async => fail('a correction never posts directly'),
      intents: _context(first),
    ).saveCorrection(
      visitId: _visitId,
      baseUpdatedAt: '2026-11-12T07:45:00.000Z',
      draft: ClinicVisitDraft(
        studentId: studentA,
        complaint: 'Fever',
        occurrence: ClinicVisitOccurrence.from(DateTime(2026, 11, 12, 7)),
      ),
    );
    expect(saved.success, isTrue);
    final before = (await first.store.load(partitionA)).intents.single;
    await first.db.close();

    final second = Harness(db: fileDb(file));
    final after = (await second.store.load(partitionA)).intents.single;
    expect(after.intentId, before.intentId);
    expect(after.idempotencyKey, before.idempotencyKey);
    expect(after.operation.wireId, 'clinic_visits.upsert');
    expect(after.baseVersion, '2026-11-12T07:45:00.000Z');
    await second.db.close();
  });

  test('a bare table name is refused, never queued', () async {
    final h = Harness();
    for (final table in ['security_rounds', 'clinic_visits']) {
      final refusal = await _refusal(
        () => h.author.author(
          partition: partitionA,
          operationId: table,
          recordId: _roundId,
          payload: const {'checkpoint': 'Gate'},
        ),
      );
      expect(
        refusal?.reason,
        IntentRefusalReason.arbitraryTable,
        reason: table,
      );
    }
    expect(await h.rowCount(), 0);
  });

  test('the retired envelope members are refused for field records', () async {
    final h = Harness();
    for (final key in ['_base_updated_at', 'table', 'tenant_id', 'id']) {
      final refusal = await _refusal(
        () => h.author.author(
          partition: partitionA,
          operationId: 'security_rounds.upsert',
          recordId: _roundId,
          payload: {'checkpoint': 'Gate', key: 'x'},
        ),
      );
      expect(refusal?.reason, IntentRefusalReason.actionEnvelope, reason: key);
    }
    final unsupported = await _refusal(
      () => h.author.author(
        partition: partitionA,
        operationId: 'clinic_visits.upsert',
        recordId: _visitId,
        payload: const {
          'student_id': studentA,
          'complaint': 'Fever',
          'visit_date': '2026-11-12',
          'medical_history': 'not allowlisted',
        },
      ),
    );
    expect(unsupported?.reason, IntentRefusalReason.unsupportedPayload);
    expect(await h.rowCount(), 0);
  });
}
