// Feature 57, stored attendance intents (b1231 P4-35): mark and correct are
// kept as typed intents, and a refusal or a conflict stays on the phone as
// "needs attention" with a plain reason.
//
// Real code: the home screen, the shipped Offline and "Needs attention" routes,
// the attendance intent save service, the production default sealer, the Drift
// store and the dispatcher. Faked: the signed-in user, connectivity, HTTP, the
// platform keystore channel and the device queue's storage. The admitting
// release gate is a TEST override; production stays disabled.

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_save_outcome.dart';
import 'package:brightpath/core/offline/intent/intent_transport.dart';
import 'package:brightpath/core/offline/intent/intent_wire_results.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/router/offline_routes.dart';
import 'package:brightpath/features/attendance/screens/attendance_intent_save.dart';
import 'package:brightpath/features/dashboard/screens/home_screen.dart';
import 'package:brightpath/features/offline_attention/offline_attention_routes.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../core/offline/intent/intent_test_support.dart';
import '../../helpers/production_intent_sealer.dart';
import '../offline_attention/attention_test_helpers.dart';

const _principal = 'teacher-a';
const _tenant = 'tenant-1';
const _school = 'school-1';
const _date = '2026-11-12';
const _seen = '2026-11-12T08:00:00.000Z';

class _Teacher extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['teacher'],
        tenantId: _tenant,
        tenantTimezone: 'Africa/Nairobi',
        organizationId: _school,
        user: User(
          id: _principal,
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-01-01T00:00:00Z',
        ),
      );
}

final _own = IntentPartition.require(
  principalId: _principal,
  tenantId: _tenant,
  schoolId: _school,
);

void main() {
  testWidgets(
    'a mark and a correction kept offline are refused or conflicted on send and '
    'stay on the phone with a plain reason',
    (tester) async {
      late AppDatabase db;
      late ProviderContainer container;
      var online = false;
      // The grant ended for the mark; somebody else changed the other register.
      final transport = FakeTransport(
        onBatch: (intents) => IntentBatchDelivered([
          for (final i in intents)
            IntentItemOutcome(
              i.intentId,
              i.recordId == recordA
                  ? IntentState.unauthorized
                  : IntentState.conflicted,
              null,
            ),
        ]),
      );
      await tester.runAsync(() async {
        db = memoryDb();
        final queue = await attentionQueue(const []);
        final sealer = await productionIntentSealer();
        container = ProviderContainer(
          overrides: [
            authProvider.overrideWith(_Teacher.new),
            appDatabaseProvider.overrideWithValue(db),
            intentPayloadSealerProvider.overrideWithValue(sealer),
            intentReleaseGateProvider.overrideWithValue(gateAll),
            intentTransportProvider.overrideWithValue(transport),
            intentCaptureLeaseProvider.overrideWithValue(
              AdmittingCaptureLease(),
            ),
            intentSessionGenerationProvider.overrideWithValue(
              () async => 'generation-1',
            ),
            isOnlineProvider.overrideWith((_) => online),
            syncQueueProvider.overrideWithValue(queue),
            dashboardStatsProvider.overrideWith(
              (_) async => <String, dynamic>{},
            ),
          ],
        );
      });
      addTearDown(container.dispose);
      addTearDown(() => db.close());

      late String markId;
      late String correctionId;
      await tester.runAsync(() async {
        final context = container.read(intentSaveContextProvider);
        final marked = await markAttendanceIntent(
          intents: context,
          partition: _own,
          recordId: recordA,
          classId: classA,
          date: _date,
          marks: const {studentA: 'present', studentB: 'late'},
        );
        expect(marked.savedOffline, isTrue, reason: marked.errorMessage);
        final corrected = await correctAttendanceIntent(
          intents: context,
          partition: _own,
          recordId: recordB,
          classId: classA,
          date: _date,
          marks: const {studentA: 'absent'},
          baseVersion: _seen,
        );
        expect(corrected.savedOffline, isTrue, reason: corrected.errorMessage);
        final kept =
            (await container.read(intentStoreProvider).load(_own)).intents;
        markId = kept.singleWhere((i) => i.recordId == recordA).intentId;
        correctionId = kept.singleWhere((i) => i.recordId == recordB).intentId;
      });

      final router = GoRouter(
        initialLocation: '/home',
        routes: [
          GoRoute(path: '/home', builder: (_, __) => const HomeScreen()),
          ...offlineRoutes,
          ...offlineAttentionRoutes,
        ],
      );
      addTearDown(router.dispose);

      Future<void> settle() async {
        for (var i = 0; i < 5; i++) {
          await tester.runAsync(
            () => Future<void>.delayed(const Duration(milliseconds: 50)),
          );
          await tester.pumpAndSettle();
        }
      }

      Finder onTile(String id, String text) => find.descendant(
            of: find.byKey(ValueKey('attention-work-$id')),
            matching: find.text(text),
          );
      final refused = intentAttentionMessage(IntentState.unauthorized);
      final conflicted = intentAttentionMessage(IntentState.conflicted);

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp.router(routerConfig: router),
        ),
      );
      await settle();
      final entry = find.byKey(const Key('offline-entry'));
      await tester.ensureVisible(entry);
      await tester.tap(entry);
      await settle();
      await tester.tap(find.byKey(const Key('offline-other-work-open')));
      await settle();
      // Still waiting: no reason is shown.
      expect(find.byKey(ValueKey('attention-work-$markId')), findsOneWidget);
      expect(onTile(markId, refused), findsNothing);

      await tester.runAsync(() async {
        online = true;
        final dispatcher = container.read(intentDispatcherProvider);
        final states = await dispatcher.sendNow([markId, correctionId]);
        expect(states[markId], IntentState.unauthorized);
        expect(states[correctionId], IntentState.conflicted);
        // A second tap sends nothing again.
        await dispatcher.sendNow([markId, correctionId]);
      });
      await settle();

      expect(onTile(markId, refused), findsOneWidget);
      expect(onTile(correctionId, conflicted), findsOneWidget);
      expect(transport.sentBatches, hasLength(1));
      final sent = {
        for (final wire in transport.sentBatches.single)
          wire['record_id']: wire,
      };
      expect(sent[recordA]!['base_version'], isNull);
      expect(sent[recordB]!['base_version'], _seen);

      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(seconds: 1));
    },
  );

  test('a conflicted correction saved while online is told to the sender',
      () async {
    TestWidgetsFlutterBinding.ensureInitialized();
    final db = memoryDb();
    final container = ProviderContainer(
      overrides: [
        authProvider.overrideWith(_Teacher.new),
        appDatabaseProvider.overrideWithValue(db),
        intentPayloadSealerProvider.overrideWithValue(
          await productionIntentSealer(),
        ),
        intentReleaseGateProvider.overrideWithValue(gateAll),
        intentTransportProvider.overrideWithValue(
          FakeTransport(
            onBatch: (intents) =>
                FakeTransport.replyAll(intents, IntentState.conflicted),
          ),
        ),
        intentCaptureLeaseProvider.overrideWithValue(AdmittingCaptureLease()),
        intentSessionGenerationProvider.overrideWithValue(
          () async => 'generation-1',
        ),
        isOnlineProvider.overrideWith((_) => true),
      ],
    );
    addTearDown(container.dispose);
    addTearDown(db.close);

    final saved = await correctAttendanceIntent(
      intents: container.read(intentSaveContextProvider),
      partition: _own,
      recordId: recordA,
      classId: classA,
      date: _date,
      marks: const {studentA: 'excused'},
      baseVersion: _seen,
    );

    expect(saved.success, isFalse);
    expect(
      saved.errorMessage,
      intentAttentionMessage(IntentState.conflicted),
    );
  });

  test('the shipped release gate admits nothing, so nothing is stored',
      () async {
    TestWidgetsFlutterBinding.ensureInitialized();
    final db = memoryDb();
    final container = ProviderContainer(
      overrides: [
        authProvider.overrideWith(_Teacher.new),
        appDatabaseProvider.overrideWithValue(db),
      ],
    );
    addTearDown(container.dispose);
    addTearDown(db.close);

    final saved = await markAttendanceIntent(
      intents: container.read(intentSaveContextProvider),
      partition: _own,
      recordId: recordA,
      classId: classA,
      date: _date,
      marks: const {studentA: 'present'},
    );

    expect(saved.success, isFalse);
    expect(await db.select(db.offlineIntents).get(), isEmpty);
  });
}
