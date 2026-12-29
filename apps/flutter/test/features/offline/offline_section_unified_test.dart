// Feature 57 FR-024/FR-025, feature 27 US-27.4: the Offline section never
// shows zero for work it could not read, never drops work of an operation the
// release does not list, and its new states work with a screen reader and at
// 200 percent text.

import 'dart:async';

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/daos/offline_operation_records_dao.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/typed_operation_record.dart';
import 'package:brightpath/core/offline/unified_attention/unified_offline_counts.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_entries.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_screen.dart';
import 'package:brightpath/features/offline_outbox/outbox_store_setup.dart';
import 'package:brightpath/offline/typed_outbox_store.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/offline/unified_attention/unified_work_fixtures.dart';
import '../../helpers/offline_admission_fixtures.dart';

const _attendance = 'attendance.capture.commit';
const _grades = 'grade.entry.record';

final _attendanceOnly = NativeOfflineBoundary(
  profileId: 'TEST_NATIVE_ATTENDANCE',
  operations: const [
    NativeAdmittedOperation(
      catalogueOperationId: _attendance,
      offline: true,
      effectfulProvider: false,
    ),
  ],
  envelopes: [admitAllOfflineEnvelope()],
);

const _v1 = NativeOfflineBoundary.firstSchoolPortalV1;

const _notice = Key('offline-work-unavailable');
const _retry = Key('offline-work-retry');
const _other = Key('offline-other-work');
const _openAttention = Key('offline-other-work-open');

Widget _app(
  NativeOfflineBoundary boundary, {
  required Stream<Map<String, OfflineOperationCounts>> Function() counts,
  double textScale = 1,
}) {
  final router = GoRouter(
    initialLocation: '/offline',
    routes: [
      GoRoute(
        path: '/offline',
        builder: (_, __) => const OfflineSectionScreen(),
      ),
      GoRoute(
        path: '/offline/attention',
        builder: (_, __) => const Scaffold(body: Text('attention screen')),
      ),
    ],
  );
  return ProviderScope(
    overrides: [
      nativeOfflineBoundaryProvider.overrideWithValue(boundary),
      isOnlineProvider.overrideWithValue(true),
      offlineOperationCountsProvider.overrideWith((_) => counts()),
    ],
    child: MaterialApp.router(
      theme: ThemeData(useMaterial3: true),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context)
            .copyWith(textScaler: TextScaler.linear(textScale)),
        child: child!,
      ),
      routerConfig: router,
    ),
  );
}

Stream<Map<String, OfflineOperationCounts>> _value(
  Map<String, OfflineOperationCounts> counts,
) =>
    Stream.value(counts);

String? _status(WidgetTester tester) => tester
    .widget<Text>(find.byKey(const Key('offline-status-$_attendance')))
    .data;

void main() {
  group('AC4 an unreadable store shows as unavailable, never zero', () {
    testWidgets('a failed read is not shown as Ready, and can be retried',
        (tester) async {
      var reads = 0;
      await tester.pumpWidget(
        _app(
          _attendanceOnly,
          counts: () {
            reads += 1;
            return Stream.error(StateError('unreadable'));
          },
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byKey(_notice), findsOneWidget);
      expect(find.text('Saved work could not be checked'), findsOneWidget);
      expect(_status(tester), 'Status unavailable');
      expect(find.text('Ready'), findsNothing);

      final before = reads;
      await tester.tap(find.byKey(_retry));
      await tester.pumpAndSettle();
      expect(reads, before + 1);
    });

    testWidgets('a partly unreadable read keeps the attention it did find',
        (tester) async {
      await tester.pumpWidget(
        _app(
          _attendanceOnly,
          counts: () => _value(
            UnifiedOfflineCounts(
              const {_attendance: OfflineOperationCounts(attention: 1)},
              unreadable: const {OfflineWorkStore.typedOutbox},
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byKey(_notice), findsOneWidget);
      expect(_status(tester), 'Needs attention');
    });

    testWidgets('a partly unreadable read never claims a waiting count',
        (tester) async {
      await tester.pumpWidget(
        _app(
          _attendanceOnly,
          counts: () => _value(
            UnifiedOfflineCounts(
              const {_attendance: OfflineOperationCounts(queued: 2)},
              unreadable: const {OfflineWorkStore.typedIntents},
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(_status(tester), 'Status unavailable');
      expect(find.textContaining('waiting to sync'), findsNothing);
    });

    testWidgets('before the first read nothing is claimed', (tester) async {
      final never = StreamController<Map<String, OfflineOperationCounts>>();
      addTearDown(never.close);
      await tester.pumpWidget(
        _app(_attendanceOnly, counts: () => never.stream),
      );
      await tester.pump();

      expect(_status(tester), 'Checking saved work');
      expect(find.text('Ready'), findsNothing);
      expect(find.byKey(_notice), findsNothing);
    });

    testWidgets('V1 still says the saved work could not be checked',
        (tester) async {
      await tester.pumpWidget(
        _app(_v1, counts: () => Stream.error(StateError('unreadable'))),
      );
      await tester.pumpAndSettle();

      expect(find.byKey(_notice), findsOneWidget);
      expect(find.byKey(const Key('offline-section-empty')), findsOneWidget);
    });
  });

  group('AC5 work of an unlisted operation is summarised, not dropped', () {
    testWidgets('V1 summarises retained work and links to Needs attention',
        (tester) async {
      await tester.pumpWidget(
        _app(
          _v1,
          counts: () => _value(
            UnifiedOfflineCounts(
              const {
                _grades: OfflineOperationCounts(queued: 1),
                'students.delete': OfflineOperationCounts(attention: 2),
              },
              states: const {
                _grades: {OfflineWorkState.waiting: 1},
                'students.delete': {
                  OfflineWorkState.unknownOutcome: 1,
                  OfflineWorkState.locked: 1,
                },
              },
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byKey(_other), findsOneWidget);
      expect(find.text('Needs attention'), findsOneWidget);
      expect(
        find.textContaining('3 saved items need attention'),
        findsOneWidget,
      );
      expect(find.textContaining('1 waiting to send'), findsOneWidget);
      expect(find.textContaining('1 with an unknown outcome'), findsOneWidget);
      expect(find.textContaining('1 locked on this phone'), findsOneWidget);
      expect(find.byKey(const Key('offline-section-empty')), findsOneWidget);
      expect(find.byKey(const Key('offline-section-list')), findsNothing);
      expect(find.byKey(const Key('offline-entry-$_grades')), findsNothing);

      await tester.tap(find.byKey(_openAttention));
      await tester.pumpAndSettle();
      expect(find.text('attention screen'), findsOneWidget);
    });

    testWidgets('only unlisted work is in the summary', (tester) async {
      await tester.pumpWidget(
        _app(
          _attendanceOnly,
          counts: () => _value(const {
            _attendance: OfflineOperationCounts(queued: 4),
            _grades: OfflineOperationCounts(attention: 1),
          }),
        ),
      );
      await tester.pumpAndSettle();

      expect(_status(tester), '4 waiting to sync');
      expect(
        find.textContaining('1 saved item needs attention'),
        findsOneWidget,
      );
      expect(find.byKey(const Key('offline-entry-$_grades')), findsNothing);
    });

    testWidgets('no summary when every row is of a listed operation',
        (tester) async {
      await tester.pumpWidget(
        _app(
          _attendanceOnly,
          counts: () => _value(const {
            _attendance: OfflineOperationCounts(attention: 1),
          }),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byKey(_other), findsNothing);
      expect(find.byKey(_notice), findsNothing);
    });
  });

  group('AC6 the new states are accessible', () {
    testWidgets('semantics labels, 48 dp targets and 200 percent text',
        (tester) async {
      tester.view.physicalSize = const Size(360, 800);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _app(
          _v1,
          textScale: 2,
          counts: () => _value(
            UnifiedOfflineCounts(
              const {_grades: OfflineOperationCounts(attention: 1)},
              unreadable: const {OfflineWorkStore.typedOutbox},
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(
        find.bySemanticsLabel(
          RegExp('Saved work could not be checked. Counts may be incomplete'),
        ),
        findsOneWidget,
      );
      expect(
        find.bySemanticsLabel(
          RegExp('Needs attention. 1 saved item needs attention'),
        ),
        findsOneWidget,
      );
      for (final key in [_retry, _openAttention]) {
        await tester.ensureVisible(find.byKey(key));
        await tester.pumpAndSettle();
        final height = tester.getSize(find.byKey(key)).height;
        expect(height, greaterThanOrEqualTo(48));
      }
      await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
      await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
      expect(tester.takeException(), isNull);
      handle.dispose();
    });

    testWidgets('checking has a label', (tester) async {
      final handle = tester.ensureSemantics();
      final never = StreamController<Map<String, OfflineOperationCounts>>();
      addTearDown(never.close);
      await tester.pumpWidget(
        _app(_attendanceOnly, counts: () => never.stream),
      );
      await tester.pump();

      expect(
        find.bySemanticsLabel('Attendance. Checking saved work'),
        findsOneWidget,
      );
      handle.dispose();
    });
  });

  _outboxWritesReachTheOpenSection();

  group('AC3 a changed sign-in never shows the previous counts', () {
    test('while the new scope is being read nothing is claimed', () async {
      final stores = WorkStores();
      addTearDown(stores.db.close);
      await stores.record('r-1', state: 'conflict');
      final auth = _SwitchingAuth();
      final container = ProviderContainer(
        overrides: [
          authProvider.overrideWith(() => auth),
          appDatabaseProvider.overrideWithValue(stores.db),
          nativeOfflineBoundaryProvider.overrideWithValue(_attendanceOnly),
          isOnlineProvider.overrideWithValue(true),
        ],
      );
      addTearDown(container.dispose);
      final subscription = container.listen(
        offlineSectionEntriesProvider,
        (_, __) {},
      );
      addTearDown(subscription.close);
      await container.read(offlineOperationCountsProvider.future);
      expect(
        subscription.read().single.status,
        OfflineEntryStatus.needsAttention,
      );

      auth.switchTo(const Scope(principal: 'teacher-b'));
      final during = subscription.read().single;

      expect(during.status, OfflineEntryStatus.ready);
      expect(during.countsRead, OfflineWorkRead.checking);
      await container.read(offlineOperationCountsProvider.future);
      final after = subscription.read().single;
      expect(after.countsRead, OfflineWorkRead.complete);
      expect(after.status, OfflineEntryStatus.ready);
    });
  });
}

void _outboxWritesReachTheOpenSection() {
  group('an outbox write reaches the open section', () {
    test('insert and save both re-read without reopening', () async {
      final stores = WorkStores();
      addTearDown(stores.db.close);
      await ensureOperationOutboxTable(stores.db);
      final container = ProviderContainer(
        overrides: [
          authProvider.overrideWith(() => authFor(mine)),
          appDatabaseProvider.overrideWithValue(stores.db),
          nativeOfflineBoundaryProvider.overrideWithValue(_attendanceOnly),
          isOnlineProvider.overrideWithValue(true),
        ],
      );
      addTearDown(container.dispose);
      final subscription = container.listen(
        offlineSectionEntriesProvider,
        (_, __) {},
      );
      addTearDown(subscription.close);
      await container.read(offlineOperationCountsProvider.future);
      OfflineEntryStatus status() => subscription.read().single.status;
      expect(status(), OfflineEntryStatus.ready);

      // No notification from the test: the store has to send its own.
      final store = DriftTypedOutboxStore(stores.db);
      await stores.outbox('o-1');
      await until(() => status() == OfflineEntryStatus.queued);

      final record = (await store.open(
        principalId: mine.principal,
        tenantId: mine.tenant,
        schoolId: mine.school,
      ))
          .single;
      await store.save(
        record.transition(OutboxState.sending).transition(OutboxState.conflict),
      );
      await until(() => status() == OfflineEntryStatus.needsAttention);
    });
  });
}

class _SwitchingAuth extends AuthNotifier {
  @override
  AuthState build() => authFor(mine).build();

  void switchTo(Scope scope) => state = authFor(scope).build();
}
