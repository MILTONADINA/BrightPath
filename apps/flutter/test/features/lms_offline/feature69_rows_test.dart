// Feature 69 (BPB-LMS-OFFLINE-EXPERIENCE) native client row proofs. The server
// owns every decision; these tests prove what the phone does with it: it never
// shows an unadmitted LMS operation, always states the recovery path, keeps
// transfer and print honest and never claims more than was proved.
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/pull/authorization_lease.dart';
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:brightpath/features/lms_offline/data_cost_warning_gate.dart';
import 'package:brightpath/features/lms_offline/lms_offline_notice.dart';
import 'package:brightpath/features/lms_offline/lms_offline_outcome.dart';
import 'package:brightpath/features/lms_offline/media_alternative_view.dart';
import 'package:brightpath/features/offline_outbox/outbox_copy.dart';
import 'package:brightpath/offline/offline_copy.dart';
import 'package:brightpath/offline/revoked_entitlement_replay.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../accessibility/native_a11y_harness.dart';
import '../offline_preload/us57_1_offline_preload_screen_test.dart'
    show Harness;

const _lmsOps = [
  'lms.offline.preload.authorize',
  'lms.offline.lease.renew',
  'lms.offline.lease.revoke',
  'lms.offline.quiz.package',
  'lms.media.representations.read',
  'lms.material.print',
  'lms.offline.transfer.reserve',
  'lms.channel.sms.assignment_notice',
  'lms.channel.ussd.grades',
  'release.lms.claims.read',
];

Widget _gate(
  String op, {
  NativeOfflineBoundary boundary = NativeOfflineBoundary.firstSchoolPortalV1,
  bool online = true,
}) =>
    ProviderScope(
      overrides: [
        nativeOfflineBoundaryProvider.overrideWithValue(boundary),
        isOnlineProvider.overrideWithValue(online),
      ],
      child: MaterialApp(
        home: NativeOperationGate(
          operationId: op,
          child: const Text('operation-body', key: Key('op-body')),
        ),
      ),
    );

NativeOfflineBoundary _admitting(List<String> ops, {bool offline = false}) =>
    NativeOfflineBoundary(
      profileId: 'TEST_PROFILE',
      operations: [
        for (final op in ops)
          NativeAdmittedOperation(
            catalogueOperationId: op,
            offline: offline,
            effectfulProvider: false,
          ),
      ],
    );

void main() {
  testWidgets(
      'BP-BLUEPRINT-0672-001 FR-001: a disabled profile preloads nothing and an expired or rolled-back lease locks cached content',
      (tester) async {
    final h = Harness(
      enabled: false,
      answer: (p) async => throw StateError('no network call may happen'),
    );
    await tester.pumpWidget(h.app());
    await tester.pumpAndSettle();
    expect(h.calls, 0);
    expect(find.byKey(const Key('preload-refusal')), findsOneWidget);

    final t0 = DateTime.utc(2027, 1, 1, 8);
    LeaseCustody custody(Duration life) => LeaseCustody.observed(
          LeaseSummary(
            leaseId: 'l1',
            state: LeaseState.active,
            issuedAt: t0,
            expiresAt: t0.add(life),
            token: 't',
          ),
          t0,
          t0,
        );
    final expired = evaluateLease(
      custody(const Duration(hours: 1)),
      t0.add(const Duration(hours: 2)),
      null,
    );
    expect(expired.admitted, isFalse);
    expect(expired.reason, 'LEASE_EXPIRED');
    final seen = evaluateLease(
      custody(const Duration(hours: 8)),
      t0.add(const Duration(hours: 3)),
      null,
    ).custody;
    final rolled = evaluateLease(seen, t0, null);
    expect(rolled.reason, reasonClockRollback);
    final revoked = custody(const Duration(hours: 8)).renewed(
      LeaseSummary(
        leaseId: 'l1',
        state: LeaseState.revoked,
        issuedAt: t0,
        expiresAt: t0.add(const Duration(hours: 8)),
        token: 't',
      ),
    );
    expect(evaluateLease(revoked, t0, null).reason, 'LEASE_REVOKED');
  });

  testWidgets(
      'BP-BLUEPRINT-0675-001 FR-002 NOT_PROVEN (widget not yet shown by any screen): an offline quiz is absent in release 1 and a refused package states how to continue when connected',
      (tester) async {
    await tester.pumpWidget(_gate('lms.offline.quiz.package'));
    expect(find.byKey(const Key('op-body')), findsNothing);
    expect(
      find.byKey(const Key('native-operation-gate-absent')),
      findsOneWidget,
    );

    final outcome =
        lmsOfflineOutcomeFrom(code: 'LMS_OFFLINE.QUIZ.UNAVAILABLE')!;
    expect(outcome.kind, LmsOfflineOutcomeKind.quizOnlineOnly);
    await tester.pumpWidget(
      MaterialApp(home: Scaffold(body: LmsOfflineNotice(outcome: outcome))),
    );
    expect(find.text(kQuizOnlineOnlyMessage), findsOneWidget);
    expect(find.text(kQuizConnectedRecovery), findsOneWidget);
    expect(kQuizConnectedRecovery, contains('connected'));
    expect(kQuizConnectedRecovery, contains('time keeps running'));
  });

  testWidgets(
      'BP-BLUEPRINT-0676-001 FR-003 NOT_PROVEN (needs the on-device measurement): an admitted journey without an offline envelope degrades to the explicit connect-to-continue state offline',
      (tester) async {
    final boundary = _admitting(['lms.media.representations.read']);
    await tester.pumpWidget(
      _gate(
        'lms.media.representations.read',
        boundary: boundary,
        online: false,
      ),
    );
    expect(find.byKey(const Key('op-body')), findsNothing);
    expect(
      find.byKey(const Key('native-operation-gate-needsConnection')),
      findsOneWidget,
    );
    expect(
      find.byKey(const Key('native-operation-gate-explicit-offline')),
      findsOneWidget,
    );
    expect(find.text(kExplicitOfflineMessage), findsOneWidget);
    // Offline: true without an envelope promises nothing offline.
    final claimed = _admitting(
      ['lms.media.representations.read'],
      offline: true,
    );
    expect(claimed.offlineOperationIds(), isEmpty);
    expect(claimed.mayQueue('lms.media.representations.read'), isFalse);
  });

  testWidgets(
      'BP-BLUEPRINT-0677-001 FR-004 NOT_PROVEN (widget not yet shown by any screen): with no compatible representation the text alternative shows and the player never appears blank',
      (tester) async {
    Widget view(String? chosen, String? alt) => MaterialApp(
          home: Scaffold(
            body: MediaAlternativeView(
              chosenRepresentationId: chosen,
              textAlternative: alt,
              playerBuilder: (id) => Text('player:$id'),
            ),
          ),
        );
    await tester.pumpWidget(view(null, 'Transcript of the lesson'));
    expect(find.byKey(const Key('media-player')), findsNothing);
    expect(find.byKey(const Key('media-video-unavailable')), findsOneWidget);
    expect(find.text('Transcript of the lesson'), findsOneWidget);
    await tester.pumpWidget(view('h264', 'Transcript of the lesson'));
    expect(find.text('player:h264'), findsOneWidget);
    expect(find.text('Transcript of the lesson'), findsOneWidget);
    await tester.pumpWidget(view(null, '  '));
    expect(find.byKey(const Key('media-no-alternative')), findsOneWidget);
  });

  testWidgets(
      'BP-BLUEPRINT-0678-001 FR-005 NOT_PROVEN (widget not yet shown by any screen): the data-cost warning precedes a transfer, nothing starts unconfirmed and no resume is promised',
      (tester) async {
    var started = 0;
    var cancelled = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: DataCostWarningGate(
            sizeBytes: 3 * 1024 * 1024,
            onConfirmed: () => started++,
            onCancelled: () => cancelled++,
          ),
        ),
      ),
    );
    expect(
      find.text('This will use about 3.0 MB of mobile data.'),
      findsOneWidget,
    );
    expect(started, 0);
    expect(
      find.textContaining(RegExp('resum', caseSensitive: false)),
      findsNothing,
    );
    expect(find.byKey(const Key('data-cost-restart-note')), findsOneWidget);
    await tester.tap(find.byKey(const Key('data-cost-cancel')));
    expect([started, cancelled], [0, 1]);
    await tester.tap(find.byKey(const Key('data-cost-continue')));
    expect([started, cancelled], [1, 1]);
    expect(DataCostWarningGate.sizeLabel(1), '1 KB');

    final refused = lmsOfflineOutcomeFrom(
      code: 'LMS_OFFLINE.TRANSFER.LIMIT_EXCEEDED',
    )!;
    expect(refused.kind, LmsOfflineOutcomeKind.transferRefused);
    expect(refused.recovery, contains('restart from the beginning'));
    expect(
      lmsOfflineOutcomeFrom(code: 'LMS_OFFLINE.TRANSFER.CATEGORY_UNDECLARED')
          ?.kind,
      LmsOfflineOutcomeKind.transferRefused,
    );
  });

  testWidgets(
      'BP-BLUEPRINT-0679-001 FR-006 NOT_PROVEN (widget not yet shown by any screen): refusal notices and the transfer warning keep 48 dp targets, labels and contrast at 200 percent text',
      (tester) async {
    final handle = tester.ensureSemantics();
    usePhoneSurface(tester);
    final outcome = lmsOfflineOutcomeFrom(code: 'LMS_OFFLINE.PRINT.REFUSED')!;
    await tester.pumpWidget(
      a11yHarness(
        textScale: 2.0,
        child: Scaffold(
          body: SingleChildScrollView(
            child: Column(
              children: [
                LmsOfflineNotice(
                  outcome: outcome,
                  actionLabel: 'Read text version',
                  onAction: () {},
                ),
                DataCostWarningGate(
                  sizeBytes: 2048,
                  onConfirmed: () {},
                  onCancelled: () {},
                ),
              ],
            ),
          ),
        ),
      ),
    );
    expect(tester.takeException(), isNull);
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
    await expectLater(tester, meetsGuideline(textContrastGuideline));
    expect(
      tester.getSize(find.byKey(const Key('lms-offline-action'))).height,
      greaterThanOrEqualTo(48),
    );
    handle.dispose();
  });

  testWidgets(
      'BP-BLUEPRINT-0680-001 FR-007: an admitted SMS notice never admits USSD grades and release 1 shows neither channel',
      (tester) async {
    final smsOnly = _admitting(['lms.channel.sms.assignment_notice']);
    expect(
      smsOnly.stateOf('lms.channel.sms.assignment_notice', online: true),
      NativeOperationState.ready,
    );
    expect(
      smsOnly.stateOf('lms.channel.ussd.grades', online: true),
      NativeOperationState.absent,
    );
    await tester
        .pumpWidget(_gate('lms.channel.ussd.grades', boundary: smsOnly));
    expect(find.byKey(const Key('op-body')), findsNothing);
    for (final op in [
      'lms.channel.sms.assignment_notice',
      'lms.channel.ussd.grades',
    ]) {
      expect(
        NativeOfflineBoundary.firstSchoolPortalV1.stateOf(op, online: true),
        NativeOperationState.absent,
      );
    }
    final denied = lmsOfflineOutcomeFrom(code: 'LMS_OFFLINE.CHANNEL.DENIED')!;
    expect(denied.kind, LmsOfflineOutcomeKind.channelDenied);
    expect(denied.message, isNot(contains('grade')));
  });

  testWidgets(
      'BP-BLUEPRINT-0681-001 FR-008 NOT_PROVEN (widget not yet shown by any screen): essential content reads without video and a refused print shows the on-screen text recovery',
      (tester) async {
    await tester.pumpWidget(_gate('lms.material.print'));
    expect(find.byKey(const Key('op-body')), findsNothing);
    final refused = lmsOfflineOutcomeFrom(code: 'LMS_OFFLINE.PRINT.REFUSED')!;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Column(
            children: [
              LmsOfflineNotice(outcome: refused),
              MediaAlternativeView(
                chosenRepresentationId: null,
                textAlternative: 'Essential lesson text',
                playerBuilder: (id) => Text('player:$id'),
              ),
            ],
          ),
        ),
      ),
    );
    expect(find.text(kPrintRefusedMessage), findsOneWidget);
    expect(find.text(kPrintRefusedRecovery), findsOneWidget);
    expect(find.text('Essential lesson text'), findsOneWidget);
    expect(find.byKey(const Key('media-player')), findsNothing);
  });

  test(
      'BP-BLUEPRINT-0682-001 FR-009: the release-1 native boundary admits no LMS operation, so no screen can claim one verified or enabled',
      () {
    const boundary = NativeOfflineBoundary.firstSchoolPortalV1;
    for (final op in _lmsOps) {
      expect(boundary.stateOf(op, online: true), NativeOperationState.absent);
      expect(boundary.stateOf(op, online: false), NativeOperationState.absent);
      expect(boundary.entryStatus(op, online: true), isNull);
      expect(boundary.mayQueue(op), isFalse);
    }
    expect(boundary.offlineOperationIds(), isEmpty);
    expect(boundary.operations, isEmpty);
  });

  test(
      'BP-BLUEPRINT-0683-001 FR-010: a revoked lease or entitlement locks cached LMS work, never replays it, and device loss claims no recall',
      () {
    const record = TypedOperationRecord(
      intentId: 'i1',
      catalogueOperationId: 'lms.offline.transfer.reserve',
      idempotencyKey: 'lms.offline.transfer.reserve:i1',
      state: OutboxState.pending,
    );
    const live = ReplayFacts(
      entitlementValid: true,
      profileValid: true,
      providerGateOpen: true,
      withinCompatibilityWindow: true,
    );
    expect(decideReplay(record, live), ReplayDecision.send);
    const revoked = ReplayFacts(
      entitlementValid: false,
      profileValid: true,
      providerGateOpen: true,
      withinCompatibilityWindow: true,
    );
    expect(decideReplay(record, revoked), ReplayDecision.lock);
    const mismatched = TypedOperationRecord(
      intentId: 'i1',
      catalogueOperationId: 'lms.offline.transfer.reserve',
      idempotencyKey: 'other-key',
      state: OutboxState.pending,
    );
    expect(decideReplay(mismatched, live), ReplayDecision.lock);
    expect(kDeviceLossRpoStatement, contains('cannot be recovered'));
    expect(kDeviceLossRpoStatement, isNot(contains('recall')));
    expect(kLockedMessage, contains('was not sent'));
  });

  test(
      'BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0683-001 FR-011: pending, conflict, indeterminate and locked offline states have distinct text labels and never read as saved',
      () {
    final states = [
      OutboxState.pending,
      OutboxState.conflict,
      OutboxState.indeterminate,
      OutboxState.locked,
    ];
    final labels = states.map(stateLabel).toSet();
    expect(labels, hasLength(states.length));
    for (final s in states) {
      expect(stateLabel(s).toLowerCase(), isNot(contains('saved')));
      expect(stateIcon(s), isNotNull);
    }
    expect(stateLabel(OutboxState.locked), contains('will not be sent'));
    expect(pendingUploadLabel(2), '2 changes waiting to upload');
    expect(pendingUploadLabel(1), '1 change waiting to upload');
  });

  testWidgets(
      'BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0678-001 FR-012 NOT_PROVEN (widget not yet shown by any screen): a rate-limited preload or reservation states the server wait with a one-second floor',
      (tester) async {
    final out = lmsOfflineOutcomeFrom(
      code: 'LMS_OFFLINE.RATE.LIMITED',
      retryAfterSeconds: 120,
    )!;
    expect(out.kind, LmsOfflineOutcomeKind.rateLimited);
    expect(out.retryAfterSeconds, 120);
    expect(out.recovery, 'Try again in 120 seconds.');
    final floor = lmsOfflineOutcomeFrom(
      code: 'LMS_OFFLINE.RATE.LIMITED',
      retryAfterSeconds: 0,
    )!;
    expect(floor.retryAfterSeconds, 1);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(body: LmsOfflineNotice(outcome: out)),
      ),
    );
    await tester.pump(const Duration(minutes: 5));
    expect(find.text('Try again in 120 seconds.'), findsOneWidget);
    expect(lmsOfflineOutcomeFrom(code: 'SOMETHING.ELSE'), isNull);
  });
}
