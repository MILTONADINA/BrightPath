import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/router/payment_routes.dart';
import 'package:brightpath/offline/offline_envelope_contract.dart';
import 'package:brightpath/features/payments/domain/mpesa_payment_confirmation.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';
import 'package:brightpath/features/payments/presentation/providers/payment_provider.dart';
import 'package:brightpath/features/payments/presentation/screens/payment_pending_screen.dart';
import 'package:brightpath/features/payments/presentation/screens/payment_result_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

const _attendance = 'attendance.capture.commit';

// Feature 39 FR-001/FR-002: offline-capable only when an admitted, complete
// envelope in the same profile names the operation.
const _attendanceEnvelope = OfflineEnvelope(
  journeyId: 'attendance.capture',
  preloadAuthorityOperationId: 'attendance.roster.preload',
  partition: OfflinePartition(
    principalId: 'p1',
    tenantId: 't1',
    schoolId: 's1',
    schemaProfileVersion: 'v1',
  ),
  datasetVersion: 'd1',
  maxItems: 500,
  maxBytes: 1000000,
  maxAgeSeconds: 3600,
  custodyKeyRef: 'platform-keystore',
  logoutRecovery: 'purge',
  deviceLossRpoStatement:
      'Unsynced attendance on a lost device is not recoverable.',
  offlineOperations: [_attendance],
);

const _attendanceOnly = NativeOfflineBoundary(
  profileId: 'TEST_NATIVE_ATTENDANCE',
  operations: [
    NativeAdmittedOperation(
      catalogueOperationId: _attendance,
      offline: true,
      effectfulProvider: false,
    ),
  ],
  envelopes: [_attendanceEnvelope],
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
  envelopes: [_attendanceEnvelope],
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

/// Flow notifier that never polls or touches the network; tests drive it.
class _FakeFlow extends MpesaFlowNotifier {
  _FakeFlow(this._initial);

  final MpesaFlowState _initial;
  int forceChecks = 0;

  @override
  MpesaFlowState build() => _initial;

  void emit(MpesaFlowState next) => state = next;

  @override
  Future<void> forceCheck() async => forceChecks++;
}

final _invoice = Invoice(
  id: 'inv-1',
  invoiceNumber: 'INV-001',
  studentId: 'stu-1',
  totalAmount: 5000,
  amountPaid: 0,
  balance: 5000,
  status: 'pending',
  dueDate: DateTime(2026, 12, 31),
);

const _checkoutId = 'ws_CO_fr004';

final _attempt = MpesaPaymentAttempt(
  invoice: _invoice,
  paymentId: 'pay-fr004',
  checkoutRequestId: _checkoutId,
  requestedAmountMinor: 2000,
);

const _confirmation = MpesaPaymentConfirmation(
  paymentId: 'pay-fr004',
  invoiceId: 'inv-1',
  invoiceNumber: 'INV-001',
  currency: 'KES',
  receivedAmountMinor: 200000,
  balanceMinor: 300000,
  receiptNumber: 'QWE123XYZ',
);

const _waiting = MpesaFlowState(
  status: MpesaFlowStatus.waitingForCallback,
  checkoutRequestId: _checkoutId,
  paymentId: 'pay-fr004',
  invoiceId: 'inv-1',
);

/// The real payment routes behind a router, opened at [location].
Future<void> _pumpRoute(
  WidgetTester tester,
  NativeOfflineBoundary boundary, {
  required bool online,
  required String location,
  required Object extra,
  _FakeFlow? flow,
}) async {
  await tester.binding.setSurfaceSize(const Size(1200, 2000));
  addTearDown(() => tester.binding.setSurfaceSize(null));
  final router = GoRouter(
    initialLocation: '/start',
    routes: [
      GoRoute(
        path: '/start',
        builder: (context, state) => const SizedBox.shrink(),
      ),
      ...paymentRoutes,
    ],
  );
  addTearDown(router.dispose);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        nativeOfflineBoundaryProvider.overrideWithValue(boundary),
        isOnlineProvider.overrideWithValue(online),
        mpesaFlowProvider.overrideWith(() => flow ?? _FakeFlow(_waiting)),
      ],
      child: MaterialApp.router(routerConfig: router),
    ),
  );
  router.go(location, extra: extra);
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 50));
}

Map<String, dynamic> get _resultExtra => {
      'invoice': _invoice,
      'success': true,
      'confirmation': _confirmation,
      'receiptNumber': 'QWE123XYZ',
    };

/// The pending screen behind the settlement gate. Re-pump [build] with a new
/// [online] value to flip connectivity; the router and flow are kept.
class _PendingHarness {
  _PendingHarness(this.flow, this.boundary)
      : router = GoRouter(
          initialLocation: '/pending',
          routes: [
            GoRoute(
              path: '/pending',
              builder: (context, state) => NativeOperationGate(
                operationId: paymentSettlementOperationId,
                child: PaymentPendingScreen(attempt: _attempt),
              ),
            ),
            GoRoute(
              path: '/payments/result',
              builder: (context, state) {
                final extra = state.extra! as Map<String, dynamic>;
                return Text('RESULT success=${extra['success']}');
              },
            ),
          ],
        );

  final _FakeFlow flow;
  final NativeOfflineBoundary boundary;
  final GoRouter router;

  Widget build({required bool online}) => ProviderScope(
        overrides: [
          nativeOfflineBoundaryProvider.overrideWithValue(boundary),
          isOnlineProvider.overrideWithValue(online),
          mpesaFlowProvider.overrideWith(() => flow),
        ],
        child: MaterialApp.router(routerConfig: router),
      );
}

Future<_PendingHarness> _pumpPending(WidgetTester tester) async {
  await tester.binding.setSurfaceSize(const Size(1200, 2000));
  addTearDown(() => tester.binding.setSurfaceSize(null));
  final harness = _PendingHarness(_FakeFlow(_waiting), _withSettlement);
  addTearDown(harness.router.dispose);
  await tester.pumpWidget(harness.build(online: true));
  await tester.pump();
  return harness;
}

void main() {
  test(
      'journey: BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route',
      () {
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

  group('FR-004: every settlement route is gated', () {
    for (final online in [true, false]) {
      final mode = online ? 'online' : 'offline';

      testWidgets('FR-004: unadmitted settlement pending is absent $mode', (
        tester,
      ) async {
        await _pumpRoute(
          tester,
          _attendanceOnly,
          online: online,
          location: '/payments/pending',
          extra: _attempt,
        );
        expect(find.byType(PaymentPendingScreen), findsNothing);
        expect(
          find.byKey(const Key('native-operation-gate-absent')),
          findsOneWidget,
        );
      });

      testWidgets('FR-004: unadmitted settlement result is absent $mode', (
        tester,
      ) async {
        await _pumpRoute(
          tester,
          _attendanceOnly,
          online: online,
          location: '/payments/result',
          extra: _resultExtra,
        );
        expect(find.byType(PaymentResultScreen), findsNothing);
        expect(find.text('QWE123XYZ', findRichText: true), findsNothing);
        expect(
          find.byKey(const Key('native-operation-gate-absent')),
          findsOneWidget,
        );
      });

      testWidgets('FR-004: V1 boundary hides pending and result $mode', (
        tester,
      ) async {
        for (final route in ['/payments/pending', '/payments/result']) {
          await _pumpRoute(
            tester,
            NativeOfflineBoundary.firstSchoolPortalV1,
            online: online,
            location: route,
            extra: route.endsWith('pending') ? _attempt : _resultExtra,
          );
          expect(find.byType(PaymentPendingScreen), findsNothing);
          expect(find.byType(PaymentResultScreen), findsNothing);
          expect(
            find.byKey(const Key('native-operation-gate-absent')),
            findsOneWidget,
          );
        }
      });
    }

    testWidgets('FR-004: admitted settlement pending offline needs connection',
        (tester) async {
      await _pumpRoute(
        tester,
        _withSettlement,
        online: false,
        location: '/payments/pending',
        extra: _attempt,
      );
      expect(find.byType(PaymentPendingScreen), findsNothing);
      expect(
        find.byKey(const Key('native-operation-gate-needsConnection')),
        findsOneWidget,
      );
    });

    testWidgets('FR-004: admitted settlement result offline needs connection',
        (tester) async {
      await _pumpRoute(
        tester,
        _withSettlement,
        online: false,
        location: '/payments/result',
        extra: _resultExtra,
      );
      expect(find.byType(PaymentResultScreen), findsNothing);
      expect(
        find.byKey(const Key('native-operation-gate-needsConnection')),
        findsOneWidget,
      );
    });

    testWidgets('FR-004: admitted settlement online opens pending and result',
        (tester) async {
      await _pumpRoute(
        tester,
        _withSettlement,
        online: true,
        location: '/payments/pending',
        extra: _attempt,
      );
      expect(find.byType(PaymentPendingScreen), findsOneWidget);
      await _pumpRoute(
        tester,
        _withSettlement,
        online: true,
        location: '/payments/result',
        extra: _resultExtra,
      );
      expect(find.byType(PaymentResultScreen), findsOneWidget);
    });
  });

  group('FR-004: settlement is read only after authoritative reconciliation',
      () {
    testWidgets(
        'a completed status without the authoritative read stays '
        'pending', (tester) async {
      final h = await _pumpPending(tester);
      // Provider acceptance or a push-driven status with no confirmation.
      h.flow.emit(
        _waiting.copyWith(
          status: MpesaFlowStatus.completed,
          receiptNumber: 'QWE123XYZ',
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      expect(find.textContaining('RESULT'), findsNothing);
      expect(find.byType(PaymentPendingScreen), findsOneWidget);
    });

    testWidgets(
        'after reconnect the screen shows pending reconciliation until '
        'the authenticated read settles', (tester) async {
      final h = await _pumpPending(tester);
      expect(
        find.byKey(const Key('payment-pending-check-phone')),
        findsOneWidget,
      );

      // The device goes offline after initiation.
      await tester.pumpWidget(h.build(online: false));
      await tester.pump();
      expect(find.byType(PaymentPendingScreen), findsNothing);
      expect(
        find.byKey(const Key('native-operation-gate-needsConnection')),
        findsOneWidget,
      );

      // Reconnect: interface-online is not a settlement.
      await tester.pumpWidget(h.build(online: true));
      await tester.pump();
      await tester.pump();
      expect(
        find.byKey(const Key('payment-pending-reconciliation')),
        findsOneWidget,
      );
      expect(h.flow.forceChecks, 1, reason: 'reconnect asks the read at once');

      // A push or provider acceptance arriving first changes nothing.
      h.flow.emit(_waiting.copyWith(status: MpesaFlowStatus.completed));
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      expect(
        find.byKey(const Key('payment-pending-reconciliation')),
        findsOneWidget,
      );

      // Only the authenticated read with its confirmation settles.
      h.flow.emit(
        _waiting.copyWith(
          status: MpesaFlowStatus.completed,
          receiptNumber: 'QWE123XYZ',
          confirmation: _confirmation,
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      expect(find.text('RESULT success=true'), findsOneWidget);
    });

    testWidgets('a flow resolved while hidden leaves on the next showing', (
      tester,
    ) async {
      final h = await _pumpPending(tester);
      await tester.pumpWidget(h.build(online: false));
      await tester.pump();
      h.flow.emit(
        _waiting.copyWith(
          status: MpesaFlowStatus.failed,
          error: 'Payment was cancelled on your phone.',
        ),
      );
      await tester.pumpWidget(h.build(online: true));
      await tester.pump();
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      expect(find.text('RESULT success=false'), findsOneWidget);
    });
  });
}
