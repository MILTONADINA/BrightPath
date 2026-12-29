// ADR-012 7.1 (count unsynced work; a confirmation names the count before
// anything is discarded), feature 57 FR-023. Criteria AC3, AC4 and AC5,
// driven through the real runNativeSignOut composition.
import 'package:brightpath/core/auth/auth_offline_wipe.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/native_logout.dart';
import 'package:brightpath/core/auth/unsynced_intent_count.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/typed_operation_record.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../offline/intent/intent_test_support.dart';
import 'intent_custody_test_support.dart';

Harness _harness(SignOutRig rig) => Harness(db: rig.db);

/// The owner's typed work plus another principal's and another tenant's.
Future<List<String>> _seedMixed(SignOutRig rig) async {
  final h = _harness(rig);
  final mine = [
    await seedIntent(h),
    await seedIntent(h, partition: partitionOtherSchool, state: 'sending'),
  ];
  await seedIntent(h, partition: partitionB);
  await seedIntent(h, partition: otherTenantPartition);
  // Settled rows: the owner's go with a confirmed discard, others never.
  final settled = await seedIntent(h, state: 'committed');
  await seedIntent(h, partition: partitionB, state: 'committed');
  await seedIntent(h, partition: otherTenantPartition, state: 'committed');
  await seedOutbox(rig.db, 'mine-outbox');
  await seedOutbox(rig.db, 'mine-outbox-done', state: OutboxState.done);
  await seedOutbox(rig.db, 'b-outbox', principalId: 'teacher-b');
  await seedOutbox(
    rig.db,
    'b-outbox-done',
    principalId: 'teacher-b',
    state: OutboxState.done,
  );
  await seedOutbox(rig.db, 't2-outbox', tenantId: 'tenant-2');
  await seedOutbox(
    rig.db,
    't2-outbox-done',
    tenantId: 'tenant-2',
    state: OutboxState.done,
  );
  return [...mine, settled, 'mine-outbox', 'mine-outbox-done'];
}

Future<List<Map<String, Object?>>> _typedRows(AppDatabase db) async => [
      ...await rawRows(db, 'offline_intents'),
      ...await rawRows(db, 'operation_outbox'),
    ];

List<Object?> _ids(List<Map<String, Object?>> rows) =>
    [for (final r in rows) r['intent_id']];

class _OwnerAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: owner,
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-08-10T00:00:00Z',
        ),
        tenantId: tenant,
      );
}

void main() {
  test(
      'ADR-012 7.1 intent custody AC3: sign-out counts typed intents and typed '
      'outbox rows with the legacy queue, classified; committed rows are not '
      'counted and an unknown stored state is', () async {
    final rig = await SignOutRig.create();
    final h = _harness(rig);
    for (final state in [
      'queued',
      'pending',
      'rejected',
      'conflicted',
      'unauthorized',
      'unsupportedVersion',
      'changedAuthority',
      'sending',
      'indeterminate',
      'aStateFromANewerBuild',
      'committed',
    ]) {
      await seedIntent(h, state: state);
    }
    await seedOutbox(rig.db, 'o-pending');
    await seedOutbox(rig.db, 'o-conflict', state: OutboxState.conflict);
    await seedOutbox(rig.db, 'o-locked', state: OutboxState.locked);
    await seedOutbox(rig.db, 'o-sending', state: OutboxState.sending);
    await seedOutbox(rig.db, 'o-unknown', state: OutboxState.indeterminate);
    await seedOutbox(rig.db, 'o-maybe-sent', effectInitiated: true);
    await seedOutbox(rig.db, 'o-done', state: OutboxState.done);
    // Never counted: another principal, another tenant.
    await seedIntent(h, partition: partitionB);
    await seedIntent(h, partition: otherTenantPartition);
    await seedOutbox(rig.db, 'o-b', principalId: 'teacher-b');
    await seedOutbox(rig.db, 'o-t2', tenantId: 'tenant-2');
    await rig.queue.enqueueBatch([legacyOp('legacy-1')]);

    UnsyncedIntentCount? shown;
    final result = await rig.signOut(
      confirm: (count) async {
        shown = count;
        return false;
      },
    );

    expect(result.status, LogoutStatus.cancelled);
    expect(
      [shown?.unsent, shown?.sentUnacknowledged, shown?.indeterminate],
      [11, 2, 4],
    );
  });

  test(
      'ADR-012 7.1 intent custody AC3: an outbox row in a state this build does '
      'not know counts as unsynced', () async {
    final rig = await SignOutRig.create();
    // A table written by another schema version has no state CHECK.
    await rig.db.customStatement(
      'CREATE TABLE operation_outbox (intent_id TEXT, principal_id TEXT, '
      'tenant_id TEXT, state TEXT, effect_initiated INTEGER)',
    );
    await rig.db.customStatement(
      "INSERT INTO operation_outbox VALUES ('x', '$owner', '$tenant', "
      "'archived', 0)",
    );
    UnsyncedIntentCount? shown;
    await rig.signOut(
      confirm: (count) async {
        shown = count;
        return false;
      },
    );
    expect(shown?.total, 1);
  });

  test(
      'ADR-012 7.1 intent custody AC4: with typed work and no confirmer '
      'nothing is deleted', () async {
    final rig = await SignOutRig.create();
    await _seedMixed(rig);
    final before = await _typedRows(rig.db);

    final result = await rig.signOut();

    expect(result.discardedUnsynced, isFalse);
    expect(await _typedRows(rig.db), before);
  });

  test(
      'ADR-012 7.1 intent custody AC4: a declined confirmation cancels sign-out '
      'and deletes nothing', () async {
    final rig = await SignOutRig.create();
    await _seedMixed(rig);
    final before = await _typedRows(rig.db);

    final result = await rig.signOut(confirm: (_) async => false);

    expect(result.status, LogoutStatus.cancelled);
    expect(result.unsynced.total, 3);
    expect(await _typedRows(rig.db), before);
  });

  test(
      'ADR-012 7.1 intent custody AC4: a confirmed discard deletes that owner '
      "and tenant's rows from both stores and nobody else's", () async {
    final rig = await SignOutRig.create();
    final mine = await _seedMixed(rig);
    final before = await _typedRows(rig.db);

    final result = await rig.signOut(confirm: (_) async => true);

    expect(result.discardedUnsynced, isTrue);
    expect(
      await _typedRows(rig.db),
      [
        for (final r in before)
          if (!mine.contains(r['intent_id'])) r,
      ],
    );
  });

  test(
      'ADR-012 7.1 intent custody AC4: a typed row written after the count was '
      'shown is not covered by the confirmation and survives', () async {
    final rig = await SignOutRig.create();
    await seedIntent(_harness(rig));
    await seedOutbox(rig.db, 'named');
    late String late;

    await rig.signOut(
      confirm: (_) async {
        late = await seedIntent(_harness(rig));
        await seedOutbox(rig.db, 'late-outbox');
        return true;
      },
    );

    expect(_ids(await rawRows(rig.db, 'offline_intents')), [late]);
    expect(_ids(await rawRows(rig.db, 'operation_outbox')), ['late-outbox']);
  });

  test(
      'ADR-012 7.1 intent custody AC4: with nothing unsynced there is no prompt '
      "and only the owner's settled rows go", () async {
    final rig = await SignOutRig.create();
    final h = _harness(rig);
    await seedIntent(h, state: 'committed');
    await seedOutbox(rig.db, 'mine-done', state: OutboxState.done);
    final foreign = await seedIntent(h, partition: partitionB);
    await seedOutbox(rig.db, 'b-outbox', principalId: 'teacher-b');
    var prompted = false;

    await rig.signOut(
      confirm: (_) async {
        prompted = true;
        return true;
      },
    );

    expect(prompted, isFalse);
    expect(_ids(await rawRows(rig.db, 'offline_intents')), [foreign]);
    expect(_ids(await rawRows(rig.db, 'operation_outbox')), ['b-outbox']);
  });

  test(
      "ADR-012 7.1 intent custody AC4: the wipe's owner purge removes only "
      'settled typed rows, never unsynced ones', () async {
    final rig = await SignOutRig.create();
    final h = _harness(rig);
    final queued = await seedIntent(h);
    await seedIntent(h, state: 'committed');
    await seedOutbox(rig.db, 'mine-pending');
    await seedOutbox(rig.db, 'mine-done', state: OutboxState.done);
    final wipe = Provider<Future<void> Function()>(
      (ref) => () => wipeOfflineData(ref, purgeOwnerQueue: true),
    );
    final container = ProviderContainer(
      overrides: [
        authProvider.overrideWith(_OwnerAuth.new),
        appDatabaseProvider.overrideWithValue(rig.db),
        syncQueueProvider.overrideWithValue(rig.queue),
      ],
    );
    addTearDown(container.dispose);

    await container.read(wipe)();

    expect(_ids(await rawRows(rig.db, 'offline_intents')), [queued]);
    expect(_ids(await rawRows(rig.db, 'operation_outbox')), ['mine-pending']);
  });

  test(
      'ADR-012 7.1 intent custody AC5: an unreadable typed count discards '
      'nothing, legacy queue included', () async {
    final rig = await SignOutRig.create();
    await rig.queue.enqueueBatch([legacyOp('legacy-1')]);
    await seedOutbox(rig.db, 'mine-outbox');
    final outbox = await rawRows(rig.db, 'operation_outbox');
    await rig.db.customStatement('DROP TABLE offline_intents');
    final asked = <UnsyncedIntentCount>[];

    final result = await rig.signOut(
      confirm: (count) async {
        asked.add(count);
        return true;
      },
    );

    // The person is told, and their "yes" still discards nothing.
    expect([for (final c in asked) c.readable], [false]);
    expect(result.discardedUnsynced, isFalse);
    await rig.queue.init();
    expect([for (final o in rig.queue.all) o.id], ['legacy-1']);
    expect(await rawRows(rig.db, 'operation_outbox'), outbox);
  });

  test(
      'ADR-012 7.1 intent custody AC5: staying signed in after the unreadable '
      'notice cancels the sign-out', () async {
    final rig = await SignOutRig.create();
    await rig.db.customStatement('DROP TABLE offline_intents');

    final result = await rig.signOut(confirm: (_) async => false);

    expect(result.status, LogoutStatus.cancelled);
  });
}
