import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/sync_enqueue.dart';
import 'package:brightpath/core/offline/sync_operation_owner.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/offline/typed_outbox_author.dart'
    show TypedEnqueueRefused;
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/offline_admission_fixtures.dart';
import '../../helpers/isolated_sync_queue.dart';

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

SyncOperation _unownedOperation(String id) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'attendance-1',
      data: const {'id': 'attendance-1'},
      tenantId: '',
    );

SyncOperation _operationForTenant(String id, String tenantId) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'attendance-$id',
      data: {'id': 'attendance-$id'},
      tenantId: tenantId,
    );

Future<({ProviderContainer container, SyncQueueManager queue})> _context({
  required String? tenantId,
  String? userId = 'user-a',
}) async {
  final queue = isolatedSyncQueue(storage: FakeSecureStorage());
  await queue.init();
  final container = ProviderContainer(
    overrides: [
      authProvider.overrideWith(
        () => _FakeAuth(userId: userId, tenantId: tenantId),
      ),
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
  test('central enqueue stamps both authenticated ownership fields', () async {
    final context = await _context(tenantId: 'tenant-a');
    final auth = context.container.read(authProvider);

    final stamped = stampOperationOwner(
      _unownedOperation('op-1'),
      activeUserId: auth.user?.id,
      activeTenantId: auth.tenantId,
    );

    expect(stamped.userId, 'user-a');
    expect(stamped.tenantId, 'tenant-a');
  });

  // Feature 39 FR-003: the generic attendance table write is refused before
  // it is written to the device, after ownership validation.
  test('central enqueue refuses the generic write and persists nothing',
      () async {
    final context = await _context(tenantId: 'tenant-a');

    await expectLater(
      context.container.read(enqueueSyncProvider)(_unownedOperation('op-1')),
      throwsA(isA<TypedEnqueueRefused>()),
    );
    expect(context.queue.all, isEmpty);
  });

  test('central enqueue rejects a save while tenant scope is unavailable',
      () async {
    final context = await _context(tenantId: null);

    await expectLater(
      context.container.read(enqueueSyncProvider)(_unownedOperation('op-2')),
      throwsA(isA<StateError>()),
    );
    expect(context.queue.all, isEmpty);
  });

  test('central enqueue rejects ownership that conflicts with the session',
      () async {
    final context = await _context(tenantId: 'tenant-a');

    await expectLater(
      context.container.read(enqueueSyncProvider)(
        _operationForTenant('op-3', 'tenant-b'),
      ),
      throwsA(isA<StateError>()),
    );
    expect(context.queue.all, isEmpty);
  });

  test('batch ownership validation is atomic', () async {
    final context = await _context(tenantId: 'tenant-a');

    await expectLater(
      context.container.read(enqueueSyncBatchProvider)([
        _unownedOperation('op-4'),
        _operationForTenant('op-5', 'tenant-b'),
      ]),
      throwsA(isA<StateError>()),
    );
    expect(context.queue.all, isEmpty);
  });
}
