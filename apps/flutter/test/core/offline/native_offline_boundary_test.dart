import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

const _attendance = 'attendance.capture.commit';

const _attendanceOnly = NativeOfflineBoundary(
  profileId: 'TEST_NATIVE_ATTENDANCE',
  operations: [
    NativeAdmittedOperation(
      catalogueOperationId: _attendance,
      offline: true,
      effectfulProvider: false,
    ),
  ],
);

const _withSettlement = NativeOfflineBoundary(
  profileId: 'TEST_NATIVE_ATTENDANCE_SETTLEMENT',
  operations: [
    NativeAdmittedOperation(
      catalogueOperationId: _attendance,
      offline: true,
      effectfulProvider: false,
    ),
    NativeAdmittedOperation(
      catalogueOperationId: paymentSettlementOperationId,
      offline: false,
      effectfulProvider: true,
    ),
  ],
);

Widget _gate(NativeOfflineBoundary boundary, {required bool online}) {
  return ProviderScope(
    overrides: [
      nativeOfflineBoundaryProvider.overrideWithValue(boundary),
      isOnlineProvider.overrideWithValue(online),
    ],
    child: const MaterialApp(
      home: NativeOperationGate(
        operationId: paymentSettlementOperationId,
        child: Text('pay', key: Key('pay-screen')),
      ),
    ),
  );
}

void main() {
  test('journey: BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route', () {
    expect(_attendanceOnly.offlineOperationIds(), [_attendance]);
    expect(_attendanceOnly.mayQueue(_attendance), isTrue);
    for (final online in [true, false]) {
      expect(
        _attendanceOnly.stateOf(paymentSettlementOperationId, online: online),
        NativeOperationState.absent,
      );
    }
    expect(_withSettlement.mayQueue(paymentSettlementOperationId), isFalse);
    expect(
      _withSettlement.stateOf(paymentSettlementOperationId, online: false),
      NativeOperationState.needsConnection,
    );
    // The default (V1) boundary admits nothing at all.
    expect(
      NativeOfflineBoundary.firstSchoolPortalV1.offlineOperationIds(),
      isEmpty,
    );
  });

  test('FR-003: installing the app enables no offline route by default', () {
    final container = ProviderContainer(
      overrides: [isOnlineProvider.overrideWithValue(false)],
    );
    addTearDown(container.dispose);
    expect(
      container.read(nativeOfflineBoundaryProvider).offlineOperationIds(),
      isEmpty,
    );
    expect(
      container.read(nativeOperationStateProvider(_attendance)),
      NativeOperationState.absent,
    );
  });

  testWidgets('FR-004: unadmitted settlement is absent online', (tester) async {
    await tester.pumpWidget(_gate(_attendanceOnly, online: true));
    expect(find.byKey(const Key('pay-screen')), findsNothing);
    expect(
      find.byKey(const Key('native-operation-gate-absent')),
      findsOneWidget,
    );
  });

  testWidgets('FR-004: unadmitted settlement is absent offline', (
    tester,
  ) async {
    await tester.pumpWidget(_gate(_attendanceOnly, online: false));
    expect(find.byKey(const Key('pay-screen')), findsNothing);
    expect(
      find.byKey(const Key('native-operation-gate-absent')),
      findsOneWidget,
    );
  });

  testWidgets('FR-004: admitted settlement offline needs a connection', (
    tester,
  ) async {
    await tester.pumpWidget(_gate(_withSettlement, online: false));
    expect(find.byKey(const Key('pay-screen')), findsNothing);
    expect(find.text('Needs a connection to finish.'), findsOneWidget);
  });

  testWidgets('FR-004: admitted settlement online opens the screen', (
    tester,
  ) async {
    await tester.pumpWidget(_gate(_withSettlement, online: true));
    expect(find.byKey(const Key('pay-screen')), findsOneWidget);
  });

  test('US-27.4: Offline section statuses for an admitted operation', () {
    expect(
      _withSettlement.entryStatus(_attendance, online: false),
      OfflineEntryStatus.ready,
    );
    expect(
      _withSettlement.entryStatus(_attendance, online: false, queued: 2),
      OfflineEntryStatus.queued,
    );
    expect(
      _withSettlement.entryStatus(_attendance, online: true, attention: 1),
      OfflineEntryStatus.needsAttention,
    );
    expect(
      _withSettlement.entryStatus(paymentSettlementOperationId, online: false),
      OfflineEntryStatus.needsConnection,
    );
    expect(
      _attendanceOnly.entryStatus(paymentSettlementOperationId, online: true),
      isNull,
    );
  });
}
