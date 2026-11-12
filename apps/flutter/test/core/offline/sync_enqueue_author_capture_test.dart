// R100: identity was sampled AFTER the network await, not before it.
//
// A save service tries the online write first and only falls back to the queue
// when that request fails with a connectivity error. The op was built with no
// userId, so `_stampForActiveSession` stamped whoever was signed in AT ENQUEUE
// TIME — which, after a slow request plus an involuntary sign-out on a shared
// device, could be a different teacher. One teacher's attendance marks were
// then filed under another's identity.
//
// The fence that should have caught this could never fire: its guard is
// `op.userId.isNotEmpty && op.userId != userId`, and no payload builder ever
// set userId, so every op arrived empty and skipped the check.
//
// Fix: capture the author before the network attempt, stamp it onto the op, and
// have the enqueue PRESERVE a pre-stamped author rather than reject it. The
// drain already fences per-user (sync_service.dart `continue`s past ops whose
// userId != session and never deletes them), so the op waits safely and replays
// when its author signs back in.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/sync_enqueue.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_payloads_field_ops.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/offline_admission_fixtures.dart';

class _FakeAuth extends AuthNotifier {
  _FakeAuth({required this.userId, required this.tenantId});

  final String? userId;
  final String? tenantId;

  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        tenantId: tenantId,
        // Feature 27 FR-003: an admitted record must be bound to a leaf school.
        organizationId: 'org-a',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
        user: userId == null
            ? null
            : User(
                id: userId!,
                appMetadata: const {},
                userMetadata: const {},
                aud: 'authenticated',
                createdAt: '2026-01-01T00:00:00Z',
              ),
      );
}

Future<({ProviderContainer container, SyncQueueManager queue})> _context({
  required String? userId,
  required String? tenantId,
}) async {
  final queue = SyncQueueManager(storage: FakeSecureStorage());
  await queue.init();
  final container = ProviderContainer(
    overrides: [
      authProvider
          .overrideWith(() => _FakeAuth(userId: userId, tenantId: tenantId)),
      syncQueueProvider.overrideWithValue(queue),
      // Feature 27 FR-003: V1 admits nothing; these tests exercise an admitted
      // operation's ownership stamping.
      nativeOfflineBoundaryProvider
          .overrideWithValue(admitAllCatalogueBoundary),
    ],
  );
  addTearDown(container.dispose);
  return (container: container, queue: queue);
}

void main() {
  // All FOUR daily workflows queue through this path — attendance, grades,
  // clinic visits and security rounds. Pre-fix every builder produced
  // `userId: ''`, which is exactly why the enqueue fence, guarded on
  // `op.userId.isNotEmpty`, could never fire for any of them.
  test('every payload builder carries the captured author onto the op', () {
    expect(
      SyncPayloads.attendanceOp(
        classId: 'class-1',
        date: '2026-08-07',
        studentStatuses: const {'stu-1': 'present'},
        tenantId: 'tenant-a',
        userId: 'teacher-a',
      ).userId,
      'teacher-a',
    );
    expect(
      SyncPayloads.gradeOp(
        studentId: 'stu-1',
        subjectId: 'sub-1',
        assessmentId: 'ass-1',
        classSectionId: 'cs-1',
        termId: 'term-1',
        marksObtained: 80,
        maxMarks: 100,
        tenantId: 'tenant-a',
        userId: 'teacher-a',
      ).userId,
      'teacher-a',
    );
    expect(
      SyncFieldPayloads.clinicVisitOp(
        visitId: 'visit-1',
        studentId: 'stu-1',
        complaint: 'headache',
        tenantId: 'tenant-a',
        userId: 'nurse-a',
      ).userId,
      'nurse-a',
    );
    expect(
      SyncFieldPayloads.securityRoundOp(
        roundId: 'round-1',
        checkpoint: 'gate-1',
        tenantId: 'tenant-a',
        userId: 'guard-a',
      ).userId,
      'guard-a',
    );
  });

  test('a pre-stamped author survives an enqueue under a different session',
      () async {
    // Teacher A began the save; teacher B is signed in by the time the failed
    // request falls through to the queue.
    final context = await _context(userId: 'teacher-b', tenantId: 'tenant-a');
    final op = SyncPayloads.attendanceOp(
      classId: 'class-1',
      date: '2026-08-07',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: 'tenant-a',
      userId: 'teacher-a',
    );

    await context.container.read(enqueueSyncProvider)(op);

    // Neither misattributed to B nor discarded: A keeps authorship and the work
    // is still queued, so it replays when A signs back in.
    expect(context.queue.all, hasLength(1));
    expect(context.queue.all.single.userId, 'teacher-a');
    expect(context.queue.all.single.tenantId, 'tenant-a');
  });

  test('a fully captured owner survives enqueue after sign-out', () async {
    final context = await _context(userId: null, tenantId: null);
    final op = SyncPayloads.attendanceOp(
      classId: 'class-signed-out',
      date: '2026-08-07',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: 'tenant-a',
      userId: 'teacher-a',
    );

    await context.container.read(enqueueSyncProvider)(op);

    expect(context.queue.all, hasLength(1));
    expect(context.queue.all.single.userId, 'teacher-a');
    expect(context.queue.all.single.tenantId, 'tenant-a');
  });

  test('an unstamped op still takes the active session (legacy path)',
      () async {
    final context = await _context(userId: 'teacher-b', tenantId: 'tenant-a');
    final op = SyncPayloads.attendanceOp(
      classId: 'class-2',
      date: '2026-08-07',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: 'tenant-a',
    );

    await context.container.read(enqueueSyncProvider)(op);

    expect(context.queue.all.single.userId, 'teacher-b');
  });

  test('a fully captured owner survives a later school change', () async {
    final context = await _context(userId: 'teacher-b', tenantId: 'tenant-a');
    final op = SyncPayloads.attendanceOp(
      classId: 'class-3',
      date: '2026-08-07',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: 'tenant-b',
      userId: 'teacher-a',
    );

    await context.container.read(enqueueSyncProvider)(op);

    expect(context.queue.all, hasLength(1));
    expect(context.queue.all.single.userId, 'teacher-a');
    expect(context.queue.all.single.tenantId, 'tenant-b');
  });

  test('a partial owner from a different school is still rejected', () async {
    final context = await _context(userId: 'teacher-b', tenantId: 'tenant-a');
    final op = SyncPayloads.attendanceOp(
      classId: 'class-partial',
      date: '2026-08-07',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: 'tenant-b',
    );

    await expectLater(
      context.container.read(enqueueSyncProvider)(op),
      throwsA(isA<StateError>()),
    );
    expect(context.queue.all, isEmpty);
  });
}
