// A correction of an existing grade is retained as one typed `grades.upsert`
// intent per row BEFORE anything is sent (feature 57 FR-007/FR-008). A drop
// part-way through the batch leaves only the unresolved rows retained; the
// rows the server committed are done and are never re-sent.

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_transport.dart';
import 'package:brightpath/core/offline/intent/intent_wire_results.dart';
import 'package:brightpath/features/grades/providers/grade_versioned_online_save.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../core/offline/intent/intent_test_support.dart';

const _subject = '33333333-3333-4333-8333-333333333333';
const _assessment = '44444444-4444-4444-8444-444444444444';
const _section = '55555555-5555-4555-8555-555555555555';
const _term = '66666666-6666-4666-8666-666666666666';

Map<String, dynamic> _row(String studentId, num marks) => {
      'student_id': studentId,
      'class_section_id': _section,
      'marks_obtained': marks,
      'max_marks': 100,
      'base_updated_at': '2026-08-01T10:00:00.000Z',
    };

Future<VersionedGradeSaveResult> _save(Harness h) => saveVersionedGradesOnline(
      api: ApiClient(),
      enqueueSync: (_) async {},
      intents: IntentSaveContext(
        partition: () => h.active,
        author: h.author,
        sendNow: h.dispatcher.sendNow,
        isOnline: () => true,
      ),
      payload: {
        'subject_id': _subject,
        'assessment_id': _assessment,
        'term_id': _term,
        'grades': [_row(studentA, 70), _row(studentB, 80)],
      },
      tenantId: 'tenant-1',
      userId: 'teacher-a',
    );

void main() {
  test('a mid-batch drop leaves only the unresolved versioned rows retained',
      () async {
    final h = Harness(
      transport: FakeTransport(
        onBatch: (intents) => IntentBatchDelivered([
          IntentItemOutcome(intents[0].intentId, IntentState.committed),
          // The server deferred the second row: it stays retained.
          IntentItemOutcome(intents[1].intentId, IntentState.pending),
        ]),
      ),
    );

    final result = await _save(h);

    expect(h.transport.sentBatches, hasLength(1));
    expect(h.transport.sentBatches.single, hasLength(2));
    expect(result.success, isTrue);
    expect(result.savedOffline, isTrue);
    expect(result.acceptedStudentIds, {studentA, studentB});
    expect(result.committedOnlineStudentIds, {studentA});
    final retained = (await h.store.load(partitionA)).intents;
    final byStudent = {
      for (final intent in retained)
        intent.payload['student_id']! as String: intent.state,
    };
    expect(byStudent[studentA], IntentState.committed);
    expect(byStudent[studentB], isNot(IntentState.committed));
    for (final wire in h.transport.sentBatches.single) {
      expect(wire['operation_id'], 'grades.upsert');
      expect(wire['base_version'], '2026-08-01T10:00:00.000Z');
    }
  });

  test('no delivery retains every row and reports none as committed',
      () async {
    final h = Harness(
      transport: FakeTransport(onBatch: (_) => const IntentBatchNotDelivered()),
    );

    final result = await _save(h);

    expect(result.success, isTrue);
    expect(result.savedOffline, isTrue);
    expect(result.committedOnlineStudentIds, isEmpty);
    expect(result.acceptedStudentIds, {studentA, studentB});
    expect((await h.store.load(partitionA)).intents, hasLength(2));
  });
}
