// Feature 27 FR-003 (BP-NATIVE-OFFLINE-BOUNDARY-001): native offline support
// activates per named operation only after release admission; installing the
// app enables no offline route, and every enqueue path is refused with a typed,
// visible refusal before anything is persisted.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/sync_enqueue.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/offline/typed_outbox_author.dart'
    show TypedEnqueueRefused;

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/offline_admission_fixtures.dart';
import '../../helpers/isolated_sync_queue.dart';

class _FakeAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        tenantId: 'tenant-a',
        organizationId: 'org-a',
        tenantTimezone: 'Africa/Nairobi',
        user: User(
          id: 'teacher-a',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-01-01T00:00:00Z',
        ),
      );
}

SyncOperation _attendance() => SyncPayloads.attendanceOp(
      classId: 'class-1',
      date: '2026-11-12',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: 'tenant-a',
      userId: 'teacher-a',
    );

SyncOperation _arbitrary() => SyncOperation(
      id: 'op-arbitrary',
      type: SyncOperationType.create,
      table: 'api/v1/anything',
      entityId: 'x',
      data: const {'Authorization': 'Bearer token'},
      tenantId: 'tenant-a',
      userId: 'teacher-a',
    );

Future<({ProviderContainer container, SyncQueueManager queue})> _context(
  NativeOfflineBoundary? boundary,
) async {
  final queue = isolatedSyncQueue(storage: FakeSecureStorage());
  await queue.init();
  final container = ProviderContainer(
    overrides: [
      authProvider.overrideWith(_FakeAuth.new),
      syncQueueProvider.overrideWithValue(queue),
      if (boundary != null)
        nativeOfflineBoundaryProvider.overrideWithValue(boundary),
    ],
  );
  addTearDown(container.dispose);
  return (container: container, queue: queue);
}

void main() {
  test('FR-003 installing the app admits no catalogue operation offline', () {
    const v1 = NativeOfflineBoundary.firstSchoolPortalV1;
    expect(v1.offlineOperationIds(), isEmpty);
    final gate = OfflineQueueGate(v1, organizationId: () => 'org-a');
    for (final id in nativeCatalogueOperationIds()) {
      expect(v1.mayQueue(id), isFalse, reason: id);
      expect(
        () => gate.requireAdmitted(id),
        throwsA(
          isA<OfflineQueueRefused>().having(
            (e) => e.reason,
            'reason',
            OfflineQueueRefusalReason.notAdmitted,
          ),
        ),
      );
    }
  });

  test('FR-003 a record kind outside the closed catalogue map is denied', () {
    final gate = OfflineQueueGate(
      admitAllCatalogueBoundary,
      organizationId: () => 'org-a',
    );
    expect(catalogueOperationIdOf(_arbitrary()), isNull);
    expect(
      () => gate.admit(_arbitrary()),
      throwsA(
        isA<OfflineQueueRefused>().having(
          (e) => e.reason,
          'reason',
          OfflineQueueRefusalReason.notInCatalogue,
        ),
      ),
    );
    final update = _attendance().copyWith(type: SyncOperationType.update);
    expect(catalogueOperationIdOf(update), isNull);
  });

  test('FR-003 an admitted operation is bound to the leaf school', () {
    final gate = OfflineQueueGate(
      admitOnly(NativeCatalogueOperation.attendanceCommit),
      organizationId: () => 'org-a',
    );
    expect(gate.admit(_attendance()).organizationId, 'org-a');
    final unbound = OfflineQueueGate(
      admitOnly(NativeCatalogueOperation.attendanceCommit),
    );
    expect(
      () => unbound.admit(_attendance()),
      throwsA(
        isA<OfflineQueueRefused>().having(
          (e) => e.reason,
          'reason',
          OfflineQueueRefusalReason.unboundScope,
        ),
      ),
    );
  });

  test('FR-003 the refusal is a visible StateError message', () {
    final refusal = OfflineQueueRefused(OfflineQueueRefusalReason.notAdmitted);
    expect(refusal, isA<StateError>());
    expect(refusal.message, contains('Nothing was saved on this device'));
    expect(refusal.message, isNot(contains('Saved offline')));
  });

  // Feature 39 FR-003 / FR-010: a generic table write is refused BEFORE the
  // offline gate and before anything is written to the device; no boundary
  // (V1 or fully admitted) can make enqueueSyncProvider accept one.
  test('FR-003 enqueueSyncProvider persists nothing under the V1 boundary',
      () async {
    final context = await _context(null);
    await expectLater(
      context.container.read(enqueueSyncProvider)(_attendance()),
      throwsA(isA<TypedEnqueueRefused>()),
    );
    expect(context.queue.all, isEmpty);
  });

  test('FR-003 a typed-path record is refused by the V1 offline gate',
      () async {
    final context = await _context(null);
    final message = _arbitrary().copyWith(table: 'messages');
    await expectLater(
      context.container.read(enqueueSyncProvider)(message),
      throwsA(isA<OfflineQueueRefused>()),
    );
    expect(context.queue.all, isEmpty);
  });

  test('FR-003 a batch with one unadmitted record is refused whole', () async {
    final context = await _context(
      admitOnly(NativeCatalogueOperation.attendanceCommit),
    );
    await expectLater(
      context.container.read(enqueueSyncBatchProvider)([
        _attendance(),
        _arbitrary(),
      ]),
      throwsA(isA<TypedEnqueueRefused>()),
    );
    expect(context.queue.all, isEmpty);
  });

  test(
      'FR-003 a generic write stays refused even when its operation is '
      'admitted; the gate itself binds the admitted op to its school',
      () async {
    final context = await _context(
      admitOnly(NativeCatalogueOperation.attendanceCommit),
    );
    await expectLater(
      context.container.read(enqueueSyncProvider)(_attendance()),
      throwsA(isA<TypedEnqueueRefused>()),
    );
    expect(context.queue.all, isEmpty);
    final admitted =
        context.container.read(offlineQueueGateProvider).admit(_attendance());
    expect(admitted.organizationId, 'org-a');
    expect(
      catalogueOperationIdOf(admitted),
      NativeCatalogueOperation.attendanceCommit,
    );
  });
}
