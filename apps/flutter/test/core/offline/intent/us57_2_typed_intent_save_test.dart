// US-57.2: retain one supported authored mutation as a typed intent. Work is
// saved atomically as one intent with a stable identity before the UI calls
// it queued; anything unsupported is refused up front; a disabled release
// profile refuses rather than pretending to save.
//
// The typed-intent save path is exercised through grade corrections
// (`grades.upsert`). Attendance keeps feature 01's online-only configured
// commit (the stage-3 s57 merge kept the HEAD online path), so an offline
// attendance save is refused and never becomes an intent.

import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_release_gate.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_roster.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';
import 'package:brightpath/features/grades/providers/grade_versioned_online_save.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:flutter_test/flutter_test.dart';

import 'intent_test_support.dart';

IntentSaveContext _context(Harness h, {required bool online}) =>
    IntentSaveContext(
      partition: () => h.active,
      author: h.author,
      sendNow: h.dispatcher.sendNow,
      isOnline: () => online,
    );

/// One grade correction for [studentA], loaded at a known server version.
Future<VersionedGradeSaveResult> _save(Harness h, {bool online = false}) =>
    saveVersionedGradesOnline(
      api: ApiClient(),
      enqueueSync: (_) async {},
      intents: _context(h, online: online),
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

void main() {
  test('offline save retains exactly one intent before saying queued',
      () async {
    final h = Harness();
    final result = await _save(h);
    expect(result.success, isTrue);
    expect(result.savedOffline, isTrue);
    final intent = (await h.store.load(partitionA)).intents.single;
    expect(intent.operation.wireId, 'grades.upsert');
    expect(intent.state, IntentState.queued);
    expect(h.transport.sentBatches, isEmpty);
  });

  test('a double tap keeps one visible intent', () async {
    final h = Harness();
    await _save(h);
    await _save(h);
    expect(await h.rowCount(), 1);
  });

  test('online save reports saved only after a server commit', () async {
    final h = Harness();
    final result = await _save(h, online: true);
    expect(result.success, isTrue);
    expect(result.savedOffline, isFalse);
    expect(result.committedOnlineStudentIds, {studentA});
    expect(
      h.transport.sentBatches.single.single['operation_id'],
      'grades.upsert',
    );
  });

  test('a server conflict is attention, never a silent success', () async {
    final h = Harness(
      transport: FakeTransport(
        onBatch: (intents) =>
            FakeTransport.replyAll(intents, IntentState.conflicted),
      ),
    );
    final result = await _save(h, online: true);
    expect(result.success, isFalse);
    expect(result.errorMessage, contains('kept on this device'));
    expect(await h.rowCount(), 1);
  });

  test('a disabled release profile refuses before any saved UI', () async {
    final h = Harness(gate: const IntentReleaseGate.disabled());
    final result = await _save(h, online: true);
    expect(result.success, isFalse);
    expect(result.savedOffline, isFalse);
    expect(result.errorMessage, contains('Nothing was saved'));
    expect(await h.rowCount(), 0);
    expect(h.transport.sentBatches, isEmpty);
  });

  test('an unknown session refuses before anything is stored', () async {
    final h = Harness()..active = null;
    final result = await _save(h);
    expect(result.success, isFalse);
    expect(await h.rowCount(), 0);
  });

  test('a key failure refuses explicitly instead of claiming save', () async {
    final h = Harness();
    h.sealer.failing = true;
    final result = await _save(h);
    expect(result.success, isFalse);
    expect(result.errorMessage, contains('Nothing was saved'));
    expect(await h.rowCount(), 0);
  });

  test('an offline attendance save is refused and retains no intent', () async {
    final h = Harness();
    var posts = 0;
    final result = await AttendanceSaveService.withDeps(
      post: (_, __) async {
        posts++;
        return null;
      },
      isOnline: () => false,
    ).save(
      roster: const ConfiguredAttendanceRoster(
        session: ConfiguredAttendanceSession(
          id: classA,
          rosterVersion: 1,
          policyVersionId: recordA,
          status: 'open',
        ),
        entries: [
          ConfiguredRosterEntry(learnerId: studentA, status: 'UNMARKED'),
          ConfiguredRosterEntry(learnerId: studentB, status: 'UNMARKED'),
        ],
        enabledStatuses: ['present', 'absent'],
      ),
      attendance: const {studentA: 'present', studentB: 'absent'},
      intentId: recordB,
    );
    expect(result.success, isFalse);
    expect(result.savedOffline, isFalse);
    expect(result.errorMessage, attendanceOfflineSaveRefusedMessage);
    expect(posts, 0);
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
