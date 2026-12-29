// ADR-012 7.2 (involuntary loss erases no work, it stays fenced to its owner),
// feature 57 FR-023. Criteria AC1, AC2 and the cached-read half of AC6, driven
// through the real AuthNotifier session-event path.
import 'dart:convert';

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/intent/intent_dispatcher.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:drift/drift.dart' hide isNull;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../helpers/fake_secure_storage.dart';
import '../offline/intent/intent_test_support.dart';
import 'intent_custody_test_support.dart';

class _LostSessionAuth extends AuthNotifier {
  final storage = FakeSecureStorage();

  @override
  FlutterSecureStorage get secureStorage => storage;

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
        organizationId: 'school-1',
      );
}

/// Seeds two schools of the owner plus a cached read, then loses the session
/// the way an expired or revoked refresh token does.
Future<(Harness, List<String>)> _seedAndLoseSession(
  Future<void> Function(AppDatabase db) afterSeed,
) async {
  final h = Harness();
  addTearDown(h.db.close);
  final ids = [
    await seedIntent(h),
    await seedIntent(h, state: 'indeterminate'),
    await seedIntent(h, partition: partitionOtherSchool),
  ];
  await seedOutbox(h.db, 'outbox-1');
  await h.db.studentsDao.upsertFromApi([
    CachedStudentsCompanion(
      id: const Value('s1'),
      data: Value(jsonEncode({'name': 'Student s1'})),
      tenantId: const Value(tenant),
      locallyModified: const Value(false),
    ),
  ]);
  await afterSeed(h.db);
  final container = ProviderContainer(
    overrides: [
      authProvider.overrideWith(_LostSessionAuth.new),
      appDatabaseProvider.overrideWithValue(h.db),
    ],
  );
  addTearDown(container.dispose);
  final notifier = container.read(authProvider.notifier);
  await notifier.handleAuthSessionEventForTesting(null);
  expect(container.read(authProvider).user, isNull);
  return (h, ids);
}

void main() {
  test(
      'ADR-012 7.2 intent custody AC1: an involuntary session loss keeps every '
      'typed row of the signed-out owner byte for byte, and wipes cached reads',
      () async {
    late List<Map<String, Object?>> intents;
    late List<Map<String, Object?>> outbox;
    final (h, _) = await _seedAndLoseSession((db) async {
      intents = await rawRows(db, 'offline_intents');
      outbox = await rawRows(db, 'operation_outbox');
    });

    expect(intents, hasLength(3));
    expect(await rawRows(h.db, 'offline_intents'), intents);
    expect(await rawRows(h.db, 'operation_outbox'), outbox);
    expect(await h.db.studentsDao.getAllForTenant(tenant), isEmpty);
  });

  final swaps = <String, IntentPartition>{
    'the next principal': partitionB,
    'another tenant': otherTenantPartition,
    'another school': partitionOtherSchool,
  };
  for (final swap in swaps.entries) {
    test(
        'ADR-012 7.2 intent custody AC2: rows kept across a session loss are '
        'not readable or sendable by ${swap.key}', () async {
      final (h, ids) = await _seedAndLoseSession((_) async {});
      final before = await rawRows(h.db, 'offline_intents');
      final mine = ids.take(2).toList();

      // Positive control: the owner's own partition still reads them.
      expect((await h.store.load(partitionA)).intents, hasLength(2));

      final snapshot = await h.store.load(swap.value);
      final visible = [
        ...snapshot.intents.map((i) => i.intentId),
        ...snapshot.locked.map((i) => i.intentId),
      ];
      expect(visible.where(mine.contains), isEmpty);
      expect(await h.store.states(swap.value, mine), isEmpty);

      final transport = FakeTransport();
      final report = await IntentDispatcher(
        store: h.store,
        transport: transport,
        gate: gateAll,
        partition: () => swap.value,
      ).drain();
      expect(report.ran, isTrue);
      final sent = [
        for (final batch in transport.sentBatches)
          for (final item in batch) item['intent_id'],
      ];
      expect(sent.where(mine.contains), isEmpty);
      expect(transport.statusAsked.where(mine.contains), isEmpty);
      final after = await rawRows(h.db, 'offline_intents');
      List<Map<String, Object?>> only(List<Map<String, Object?>> rows) => [
            for (final r in rows)
              if (mine.contains(r['intent_id'])) r,
          ];
      expect(only(after), only(before));
    });
  }
}
