// FR-008 (BP-OFFLINE-INTENT-001): only generated, allowlisted operation
// records may be queued; an arbitrary table name, action envelope,
// credential or unsupported payload is refused before any saved UI; a
// generated command keeps the same intent, idempotency key, semantic digest,
// sequence and dependencies across restart.

import 'dart:convert';

import 'package:brightpath/core/offline/intent/intent_canonical_json.dart';
import 'package:brightpath/core/offline/intent/intent_catalogue.dart';
import 'package:brightpath/core/offline/intent/intent_refusal.dart';
import 'package:crypto/crypto.dart';
import 'package:flutter_test/flutter_test.dart';

import 'intent_test_support.dart';

Matcher refusedWith(IntentRefusalReason reason) => throwsA(
      isA<IntentRefusal>().having((r) => r.reason, 'reason', reason),
    );

void main() {
  // Feature 57 FR-008 / Data Requirements: `clinic_visits` MUST NOT appear in
  // the generated offline allowlist (Feature 07: every clinical operation is
  // online-only), so the catalogue carries exactly the eight non-clinical ids.
  test('the catalogue mirrors the eight backend operation ids exactly', () {
    final wireIds = IntentOperationId.values.map((o) => o.wireId).toSet();
    expect(wireIds.where((id) => id.startsWith('clinic_visits')), isEmpty);
    expect(wireIds, {
      'attendance_records.upsert',
      'grades.upsert',
      'security_rounds.upsert',
      'attendance_records.delete',
      'grades.delete',
      'security_rounds.delete',
      'students.delete',
      'classes.delete',
    });
  });

  group('refused before anything is stored', () {
    late Harness h;
    setUp(() => h = Harness());

    Future<void> author(String operationId, Map<String, Object?> payload) =>
        h.author.author(
          partition: partitionA,
          operationId: operationId,
          recordId: recordA,
          payload: payload,
        );

    test('an arbitrary table name', () async {
      await expectLater(
        author('attendance_records', attendancePayload()),
        refusedWith(IntentRefusalReason.arbitraryTable),
      );
      await expectLater(
        author('users.upsert', const {}),
        refusedWith(IntentRefusalReason.unknownOperation),
      );
      expect(await h.rowCount(), 0);
    });

    test('an action envelope or a server-owned scope field', () async {
      for (final key in ['table', 'action', 'path', 'tenant_id', 'id']) {
        await expectLater(
          author('attendance_records.upsert', {
            ...attendancePayload(),
            key: 'x',
          }),
          refusedWith(IntentRefusalReason.actionEnvelope),
        );
      }
      expect(await h.rowCount(), 0);
    });

    test('a credential-shaped key or value, even nested', () async {
      await expectLater(
        author('attendance_records.upsert', {
          ...attendancePayload(),
          'access_token': 'abc',
        }),
        refusedWith(IntentRefusalReason.credentialField),
      );
      await expectLater(
        author('attendance_records.upsert', {
          ...attendancePayload(),
          'notes': 'Bearer abcdefghijk',
        }),
        refusedWith(IntentRefusalReason.credentialField),
      );
      await expectLater(
        author('attendance_records.upsert', {
          ...attendancePayload(),
          'notes': 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig',
        }),
        refusedWith(IntentRefusalReason.credentialField),
      );
      expect(await h.rowCount(), 0);
    });

    test('an unsupported member, value or missing field', () async {
      await expectLater(
        author('attendance_records.upsert', {
          ...attendancePayload(),
          'marks_obtained': 4,
        }),
        refusedWith(IntentRefusalReason.unsupportedPayload),
      );
      await expectLater(
        author('attendance_records.upsert', {
          ...attendancePayload(),
          'notes': {'nested': true},
        }),
        refusedWith(IntentRefusalReason.unsupportedPayload),
      );
      await expectLater(
        author('attendance_records.upsert', {'date': '2026-11-12'}),
        refusedWith(IntentRefusalReason.missingRequiredField),
      );
      await expectLater(
        author('grades.delete', {'remarks': 'x'}),
        refusedWith(IntentRefusalReason.unsupportedPayload),
      );
      expect(await h.rowCount(), 0);
    });

    test('a non-UUID record id', () async {
      await expectLater(
        h.author.author(
          partition: partitionA,
          operationId: 'grades.delete',
          recordId: 'row-1',
        ),
        refusedWith(IntentRefusalReason.invalidIdentifier),
      );
    });
  });

  test('the semantic digest matches the backend canonical form', () {
    final digest = intentSemanticDigest(
      operationId: 'grades.upsert',
      recordId: recordA,
      payload: {'max_marks': 10.0, 'marks_obtained': 7.5, 'remarks': 'a"b'},
    );
    const canonical = '{"operation_id":"grades.upsert",'
        '"payload":{"marks_obtained":7.5,"max_marks":10,"remarks":"a\\"b"},'
        '"record_id":"$recordA"}';
    expect(digest, sha256.convert(utf8.encode(canonical)).toString());
  });

  test('a generated command keeps its identity across restart', () async {
    final file = tempDbFile();
    final before = Harness(db: fileDb(file));
    final first = await before.attendance(recordId: recordB);
    final second = await before.attendance(dependencies: [first.intentId]);
    await before.db.close();

    final after = Harness(db: fileDb(file));
    final restored = (await after.store.load(partitionA)).intents;
    final again = restored.singleWhere((i) => i.intentId == second.intentId);
    expect(again.idempotencyKey, second.idempotencyKey);
    expect(again.semanticDigest, second.semanticDigest);
    expect(again.sequence, second.sequence);
    expect(again.dependencies, [first.intentId]);
    expect(again.sequence, greaterThan(first.sequence));
    await after.dispatcher.drain();
    final wire = after.transport.sentBatches.single;
    expect(wire.map((w) => w['intent_id']), [first.intentId, second.intentId]);
    expect(wire.last['idempotency_key'], second.idempotencyKey);
    expect(wire.last['semantic_digest'], second.semanticDigest);
    await after.db.close();
  });
}
