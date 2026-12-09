// Feature 27 US-27.4 (BP-NATIVE-OFFLINE-BOUNDARY-001): the native Offline
// section lists only admitted operations with their status; unadmitted
// operations are absent, V1 shows the empty state, and a separately admitted
// settlement needs a connection, is pending reconciliation and is never
// shown as saved.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/database/daos/offline_operation_records_dao.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_entries.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_screen.dart';

import '../../helpers/offline_admission_fixtures.dart';

const _attendance = NativeCatalogueOperation.attendanceCommit;

final _attendanceAndSettlement = NativeOfflineBoundary(
  profileId: 'TEST_NATIVE_ATTENDANCE_SETTLEMENT',
  operations: [
    const NativeAdmittedOperation(
      catalogueOperationId: _attendance,
      offline: true,
      effectfulProvider: false,
    ),
    const NativeAdmittedOperation(
      catalogueOperationId: paymentSettlementOperationId,
      offline: false,
      effectfulProvider: true,
    ),
  ],
  // An offline operation only queues inside an admitted offline envelope.
  envelopes: [admitAllOfflineEnvelope()],
);

Widget _screen(
  NativeOfflineBoundary boundary, {
  required bool online,
  Map<String, OfflineOperationCounts> counts = const {},
  double textScale = 1,
}) {
  return ProviderScope(
    overrides: [
      nativeOfflineBoundaryProvider.overrideWithValue(boundary),
      isOnlineProvider.overrideWithValue(online),
      offlineOperationCountsProvider.overrideWith((_) => Stream.value(counts)),
    ],
    child: MaterialApp(
      theme: ThemeData(useMaterial3: true),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(
          textScaler: TextScaler.linear(textScale),
        ),
        child: child!,
      ),
      home: const OfflineSectionScreen(),
    ),
  );
}

void main() {
  testWidgets('US-27.4 V1 shows the empty state and lists no operation',
      (tester) async {
    await tester.pumpWidget(
      _screen(NativeOfflineBoundary.firstSchoolPortalV1, online: false),
    );
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('offline-section-empty')), findsOneWidget);
    expect(find.byKey(const Key('offline-section-list')), findsNothing);
    for (final id in nativeCatalogueOperationIds()) {
      expect(find.byKey(Key('offline-entry-$id')), findsNothing);
    }
  });

  testWidgets('US-27.4 only admitted operations are listed, with status',
      (tester) async {
    await tester.pumpWidget(
      _screen(
        _attendanceAndSettlement,
        online: true,
        counts: const {_attendance: OfflineOperationCounts(queued: 2)},
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('offline-entry-$_attendance')), findsOneWidget);
    expect(find.text('2 waiting to sync'), findsOneWidget);
    for (final id in nativeCatalogueOperationIds()) {
      if (id == _attendance) continue;
      expect(find.byKey(Key('offline-entry-$id')), findsNothing, reason: id);
    }
  });

  testWidgets(
      'US-27.4 an admitted settlement needs a connection offline and '
      'is never shown as saved', (tester) async {
    await tester.pumpWidget(_screen(_attendanceAndSettlement, online: false));
    await tester.pumpAndSettle();
    final status = tester.widget<Text>(
      find.byKey(const Key('offline-status-$paymentSettlementOperationId')),
    );
    expect(status.data, contains('Needs a connection to finish.'));
    expect(status.data, contains('Pending reconciliation'));
    expect(find.textContaining('saved', findRichText: true), findsNothing);
    expect(find.textContaining('Saved', findRichText: true), findsNothing);
  });

  testWidgets('US-27.4 attention outranks queued and rows are 48 dp targets',
      (tester) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(
      _screen(
        _attendanceAndSettlement,
        online: false,
        counts: const {
          _attendance: OfflineOperationCounts(queued: 1, attention: 1),
        },
        textScale: 2,
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Needs attention'), findsOneWidget);
    final row = find.byKey(const Key('offline-entry-$_attendance'));
    expect(tester.getSize(row).height, greaterThanOrEqualTo(48));
    expect(
      find.bySemanticsLabel('Attendance. Needs attention'),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
    handle.dispose();
  });

  test('US-27.4 entries equal the admitted operations exactly', () {
    final entries = offlineSectionEntries(
      boundary: _attendanceAndSettlement,
      online: false,
      counts: const {},
    );
    expect(
      entries.map((e) => e.catalogueOperationId),
      [_attendance, paymentSettlementOperationId],
    );
    expect(entries.first.status, OfflineEntryStatus.ready);
    expect(entries.last.status, OfflineEntryStatus.needsConnection);
    expect(
      offlineSectionEntries(
        boundary: NativeOfflineBoundary.firstSchoolPortalV1,
        online: true,
        counts: const {_attendance: OfflineOperationCounts(queued: 3)},
      ),
      isEmpty,
    );
  });
}
