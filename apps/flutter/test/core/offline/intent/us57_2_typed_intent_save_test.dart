// US-57.2: retain one supported authored mutation as a typed intent. Work is
// saved atomically as one intent with a stable identity before the UI calls
// it queued; anything unsupported is refused up front; a disabled release
// profile refuses rather than pretending to save.

import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_release_gate.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';
import 'package:brightpath/features/grades/providers/grade_versioned_online_save.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:flutter_test/flutter_test.dart';

import 'intent_test_support.dart';

const _students = [
  AttendanceStudent(id: studentA, name: 'Amina', admissionNumber: 'A1'),
  AttendanceStudent(id: studentB, name: 'Kofi', admissionNumber: 'K1'),
];

IntentSaveContext _context(Harness h, {required bool online}) =>
    IntentSaveContext(
      partition: () => h.active,
      author: h.author,
      sendNow: h.dispatcher.sendNow,
      isOnline: () => online,
    );

AttendanceSaveService _service(Harness h, {bool online = false}) =>
    AttendanceSaveService.withDeps(
      intents: _context(h, online: online),
      loadedCalendarDay: '2026-11-12',
    );

Future<AttendanceSaveResult> _save(AttendanceSaveService service) =>
    service.save(
      classId: classA,
      students: _students,
      attendance: const {studentA: 'present', studentB: true},
    );

void main() {
  test('offline save retains exactly one intent before saying queued',
      () async {
    final h = Harness();
    final result = await _save(_service(h));
    expect(result.success, isTrue);
    expect(result.savedOffline, isTrue);
    final intent = (await h.store.load(partitionA)).intents.single;
    expect(intent.operation.wireId, 'attendance_records.upsert');
    expect(intent.payload['date'], '2026-11-12');
    expect(intent.state, IntentState.queued);
    expect(h.transport.sentBatches, isEmpty);
  });

  test('a double tap keeps one visible intent', () async {
    final h = Harness();
    final service = _service(h);
    await _save(service);
    await _save(service);
    expect(await h.rowCount(), 1);
  });

  test('online save reports saved only after a server commit', () async {
    final h = Harness();
    final result = await _save(_service(h, online: true));
    expect(result.success, isTrue);
    expect(result.savedOffline, isFalse);
    expect(
      h.transport.sentBatches.single.single['operation_id'],
      'attendance_records.upsert',
    );
  });

  test('a server conflict is attention, never a silent success', () async {
    final h = Harness(
      transport: FakeTransport(
        onBatch: (intents) =>
            FakeTransport.replyAll(intents, IntentState.conflicted),
      ),
    );
    final result = await _save(_service(h, online: true));
    expect(result.success, isFalse);
    expect(result.errorMessage, contains('kept on this device'));
    expect(await h.rowCount(), 1);
  });

  test('a disabled release profile refuses before any saved UI', () async {
    final h = Harness(gate: const IntentReleaseGate.disabled());
    final result = await _save(_service(h, online: true));
    expect(result.success, isFalse);
    expect(result.savedOffline, isFalse);
    expect(result.errorMessage, contains('Nothing was saved'));
    expect(await h.rowCount(), 0);
    expect(h.transport.sentBatches, isEmpty);
  });

  test('an unknown session refuses before anything is stored', () async {
    final h = Harness()..active = null;
    final result = await _save(_service(h));
    expect(result.success, isFalse);
    expect(await h.rowCount(), 0);
  });

  test('a key failure refuses explicitly instead of claiming save', () async {
    final h = Harness();
    h.sealer.failing = true;
    final result = await _save(_service(h));
    expect(result.success, isFalse);
    expect(result.errorMessage, contains('Nothing was saved'));
    expect(await h.rowCount(), 0);
  });

  test('versioned grade corrections without intent wiring are refused',
      () async {
    final result = await saveVersionedGradesOnline(
      api: ApiClient(),
      enqueueSync: (_) async {},
      payload: const {
        'subject_id': classA,
        'assessment_id': classA,
        'term_id': classA,
        'grades': <Map<String, dynamic>>[],
      },
      tenantId: 'tenant-1',
      userId: 'teacher-a',
    );
    expect(result.success, isFalse);
  });

  test('versioned grade corrections become typed grade intents', () async {
    final h = Harness();
    final result = await saveVersionedGradesOnline(
      api: ApiClient(),
      enqueueSync: (_) async {},
      intents: _context(h, online: false),
      payload: const {
        'subject_id': classA,
        'assessment_id': recordA,
        'term_id': recordB,
        'grades': [
          {
            'student_id': studentA,
            'class_section_id': classA,
            'marks_obtained': 7.5,
            'max_marks': 10,
            'base_updated_at': '2026-11-12T08:00:00.000Z',
          },
        ],
      },
      tenantId: 'tenant-1',
      userId: 'teacher-a',
    );
    expect(result.success, isTrue);
    expect(result.savedOffline, isTrue);
    final intent = (await h.store.load(partitionA)).intents.single;
    expect(intent.operation.wireId, 'grades.upsert');
    expect(intent.baseVersion, '2026-11-12T08:00:00.000Z');
    expect(intent.payload.containsKey('_base_updated_at'), isFalse);
  });
}
