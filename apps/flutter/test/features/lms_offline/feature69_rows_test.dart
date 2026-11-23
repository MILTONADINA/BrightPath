// Feature 69 (BPB-LMS-OFFLINE-EXPERIENCE) native client row proofs. The server
// owns every decision; these tests prove what the phone does with it: it never
// shows an unadmitted LMS operation, always states the recovery path, keeps
// transfer and print honest and never claims more than was proved.
import 'package:brightpath/core/capabilities/capability_destination_rules.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/pull/authorization_lease.dart';
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:brightpath/core/offline/pull/drift_pull_stores.dart';
import 'package:brightpath/core/offline/pull/lease_holder.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/features/lms_offline/data_cost_warning_gate.dart';
import 'package:brightpath/features/lms_offline/lms_offline_notice.dart';
import 'package:brightpath/features/lms_offline/lms_offline_outcome.dart';
import 'package:brightpath/features/lms_offline/media_alternative_view.dart';
import 'package:brightpath/features/offline_outbox/outbox_copy.dart';
import 'package:brightpath/features/offline_preload/data/offline_preload_repository.dart';
import 'package:brightpath/offline/offline_copy.dart';
import 'package:brightpath/offline/offline_envelope_contract.dart';
import 'package:brightpath/offline/revoked_entitlement_replay.dart';
import 'package:brightpath/offline/typed_outbox_author.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../accessibility/native_a11y_harness.dart';
import '../../core/offline/pull/pull_fakes.dart';
import '../offline_preload/us57_1_offline_preload_screen_test.dart' show Harness;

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

// ---------------------------------------------------------------- preload

final _preloadNow = DateTime.utc(2027, 1, 1, 8);

Map<String, dynamic> _descriptor({int? maxBytes}) {
  final d = descriptorJson(
    observedAt: _preloadNow,
    expiresAt: _preloadNow.add(const Duration(days: 1)),
    leaseExpiresAt: _preloadNow.add(const Duration(days: 1)),
  );
  d['capacity'] = {
    'max_rows': {'students': 1000},
    'max_bytes': maxBytes,
  };
  return d;
}

Map<String, dynamic> _page(
  Map<String, dynamic> dataset, {
  List<Map<String, dynamic>> students = const [],
}) =>
    {
      'success': true,
      'data': {
        'dataset': dataset,
        'page': 1,
        'collections': {
          'students': students,
          'classes': <Object>[],
          'subjects': <Object>[],
          'attendance': <Object>[],
          'messages': <Object>[],
        },
        'next_cursor': null,
      },
    };

/// Real Drift stores, the real preload repository and the real lease custody.
/// Only HTTP is faked; the local row projection is the reviewed deny-by-default
/// surface, so the test records those rows instead of inventing a table.
({OfflinePreloadRepository repo, FakeWorld world, int Function() calls})
    _preload(
  AppDatabase db, {
  required Future<Response<dynamic>> Function(String path) answer,
}) {
  var calls = 0;
  final p = partition();
  final fence = PartitionFence()..activate(p);
  final world = FakeWorld();
  final descriptors = DriftDatasetDescriptorStore(db);
  return (
    repo: OfflinePreloadRepository(
      get: (path, {queryParameters}) {
        calls++;
        return answer(path);
      },
      descriptors: descriptors,
      leases: LeaseHolder(
        store: descriptors,
        post: (path, {data, options}) async => throw offline(path),
        fence: fence,
        profileEnabled: true,
        wallClock: () => _preloadNow,
      ),
      transactions: DriftTransactionRunner(db),
      sink: FakeSink(world),
      fence: fence,
      profileEnabled: true,
      wallClock: () => _preloadNow,
    ),
    world: world,
    calls: () => calls,
  );
}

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
      'BP-BLUEPRINT-0675-001 FR-002: an offline quiz is absent, no LMS record can be queued and a refused package states the connected recovery with time still running',
      (tester) async {
    // Release 1 admits no quiz operation, online or offline.
    for (final online in [true, false]) {
      expect(
        NativeOfflineBoundary.firstSchoolPortalV1
            .stateOf('lms.offline.quiz.package', online: online),
        NativeOperationState.absent,
      );
    }
    await tester.pumpWidget(_gate('lms.offline.quiz.package'));
    expect(find.byKey(const Key('op-body')), findsNothing);
    expect(
      find.byKey(const Key('native-operation-gate-absent')),
      findsOneWidget,
    );

    // The closed native catalogue knows no LMS record kind at all.
    expect(
      nativeCatalogueOperationIds().where((id) => id.startsWith('lms.')),
      isEmpty,
    );
    expect(
      catalogueOperationIdFor(
        table: 'lms_quiz_attempts',
        type: SyncOperationType.create,
      ),
      isNull,
    );

    // Even a profile that wrongly names the quiz operation with a complete
    // offline envelope cannot author an LMS attempt: there is no generated
    // validator or catalogue entry for it, so the queue refuses by default.
    const part = OfflinePartition(
      principalId: 'user-a',
      tenantId: 'tenant-1',
      schoolId: 'school-1',
      schemaProfileVersion: 'v1',
    );
    const envelope = OfflineEnvelope(
      journeyId: 'lms_quiz',
      preloadAuthorityOperationId: 'lms.offline.preload.authorize',
      partition: part,
      datasetVersion: 'v1',
      maxItems: 1,
      maxBytes: 4096,
      maxAgeSeconds: 3600,
      custodyKeyRef: 'custody/k1',
      logoutRecovery: 'purge',
      deviceLossRpoStatement:
          'Answers on this device are lost if it is lost; they cannot be '
          'recovered from it.',
      offlineOperations: ['lms.offline.quiz.package'],
    );
    const hostile = NativeOfflineBoundary(
      profileId: 'HOSTILE_PROFILE',
      operations: [
        NativeAdmittedOperation(
          catalogueOperationId: 'lms.offline.quiz.package',
          offline: true,
          effectfulProvider: false,
        ),
      ],
      envelopes: [envelope],
    );
    expect(hostile.mayQueue('lms.offline.quiz.package'), isTrue);
    expect(
      () => authorTypedRecord(
        boundary: hostile,
        validators: const {},
        intentId: '11111111-1111-4111-8111-111111111111',
        catalogueOperationId: 'lms.offline.quiz.package',
        partition: part,
        payload: const {'answers': 'x'},
        authoredAt: _preloadNow,
        openRecordCount: 0,
      ),
      throwsA(
        isA<TypedEnqueueRefused>().having(
          (e) => e.reason,
          'reason',
          'no generated validator for operation',
        ),
      ),
    );

    // The refusal copy names the connected recovery and never pauses timing.
    final outcome =
        lmsOfflineOutcomeFrom(code: 'LMS_OFFLINE.QUIZ.UNAVAILABLE')!;
    expect(outcome.kind, LmsOfflineOutcomeKind.quizOnlineOnly);
    expect(outcome.message, kQuizOnlineOnlyMessage);
    expect(outcome.recovery, kQuizConnectedRecovery);
    expect(kQuizConnectedRecovery, contains('connected'));
    expect(kQuizConnectedRecovery, contains('time keeps running'));
    expect(kQuizConnectedRecovery, isNot(contains('saved')));
    expect(kQuizOnlineOnlyMessage, contains('not available offline'));
    await tester.pumpWidget(
      MaterialApp(home: Scaffold(body: LmsOfflineNotice(outcome: outcome))),
    );
    expect(find.text(kQuizOnlineOnlyMessage), findsOneWidget);
    expect(find.text(kQuizConnectedRecovery), findsOneWidget);
  });

  test(
      'BP-BLUEPRINT-0676-001 FR-003 NOT_PROVEN (no on-device byte, latency, memory, battery or accessibility measurement and no cohort threshold gate exists in apps/flutter/lib): preload completes with no measurement input and the local store has no measurement table',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final run = _preload(
      db,
      answer: (path) async => ok(
        _page(
          _descriptor(),
          students: [
            {'id': 's1', 'name': 'x' * 200},
          ],
        ),
        path,
      ),
    );

    // A real preload of the admitted staff dataset succeeds with no device,
    // network, battery or accessibility measurement supplied anywhere.
    expect(await run.repo.preload(partition()), isNull);
    expect(run.calls(), 1);
    expect(run.world.rows, isNotEmpty);

    // Nothing in the local store records measurement evidence or a threshold.
    final tables = await db.customSelect(
      "SELECT name FROM sqlite_master WHERE type='table' "
      "AND (name LIKE '%measurement%' OR name LIKE 'lms%')",
    ).get();
    expect(tables, isEmpty);
    final stored = await DriftDatasetDescriptorStore(db).read(partition());
    expect(stored?.descriptor, isNotNull);
    expect(stored?.descriptor?.maxBytes, isNull);
  });

  testWidgets(
      'BP-BLUEPRINT-0677-001 FR-004: only the server-chosen representation plays, no codec support is assumed and the text alternative stays available without streaming or a download offer',
      (tester) async {
    final played = <String>[];
    Widget view(String? chosen, String? alt) => MaterialApp(
          home: Scaffold(
            body: MediaAlternativeView(
              chosenRepresentationId: chosen,
              textAlternative: alt,
              playerBuilder: (id) {
                played.add(id);
                return Text('player:$id');
              },
            ),
          ),
        );

    // No server-chosen representation (the HEVC case): the player never
    // appears, the reason is stated and the transcript is still reachable.
    await tester.pumpWidget(view(null, 'Transcript of the lesson'));
    expect(find.byKey(const Key('media-player')), findsNothing);
    expect(find.byKey(const Key('media-video-unavailable')), findsOneWidget);
    expect(find.text('Transcript of the lesson'), findsOneWidget);
    expect(played, isEmpty);
    expect(
      find.textContaining(RegExp('download', caseSensitive: false)),
      findsNothing,
    );
    expect(
      find.textContaining(RegExp('stream', caseSensitive: false)),
      findsNothing,
    );

    // A chosen representation is played exactly as the server named it, with
    // no client codec probe and the alternative kept alongside.
    await tester.pumpWidget(view('h264-480p', 'Transcript of the lesson'));
    expect(played, ['h264-480p']);
    expect(find.text('player:h264-480p'), findsOneWidget);
    expect(find.text('Transcript of the lesson'), findsOneWidget);

    // A chosen representation with no text alternative and no compatible
    // alternative is still not a blank player: the missing text is stated.
    await tester.pumpWidget(view(null, '  '));
    expect(find.byKey(const Key('media-player')), findsNothing);
    expect(find.byKey(const Key('media-no-alternative')), findsOneWidget);
  });

  testWidgets(
      'BP-BLUEPRINT-0678-001 FR-005: the data-cost warning precedes a transfer, nothing starts unconfirmed and an over-limit or interrupted transfer is never called resumable',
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
    expect(
      find.textContaining('starts again from the beginning'),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const Key('data-cost-cancel')));
    expect([started, cancelled], [0, 1]);
    await tester.tap(find.byKey(const Key('data-cost-continue')));
    expect([started, cancelled], [1, 1]);
    expect(DataCostWarningGate.sizeLabel(1), '1 KB');
    expect(DataCostWarningGate.sizeLabel(1024 * 1024), '1.0 MB');

    // The server's refusal is shown as refused-before-transfer, and neither
    // the message nor the recovery ever promises resumption.
    final refused = lmsOfflineOutcomeFrom(
      code: 'LMS_OFFLINE.TRANSFER.LIMIT_EXCEEDED',
    )!;
    expect(refused.kind, LmsOfflineOutcomeKind.transferRefused);
    expect(refused.message, contains('not started'));
    expect(refused.recovery, contains('restart from the beginning'));
    expect(
      '${refused.message} ${refused.recovery}',
      isNot(contains(RegExp('resum', caseSensitive: false))),
    );
    expect(
      lmsOfflineOutcomeFrom(code: 'LMS_OFFLINE.TRANSFER.CATEGORY_UNDECLARED')
          ?.kind,
      LmsOfflineOutcomeKind.transferRefused,
    );
    expect(lmsOfflineOutcomeFrom(code: 'LMS_OFFLINE.TRANSFER.UNKNOWN'), isNull);
  });

  testWidgets(
      'BP-BLUEPRINT-0679-001 FR-006 NOT_PROVEN (no native LMS journey is enabled or routed, so WCAG 2.2 AA per journey cannot be verified; only two unmounted controls are measured): the LMS refusal and transfer controls keep 48 dp targets, labels and contrast at 200 percent text',
      (tester) async {
    // No LMS route is registered or gated: default deny, no admission rule.
    expect(
      nativeCapabilityRules.where((r) => r.routePrefix.startsWith('/lms')),
      isEmpty,
    );
    expect(capabilityRuleFor('/lms/materials'), isNull);
    expect(
      nativeCatalogueOperationIds().where((id) => id.startsWith('lms.')),
      isEmpty,
    );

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
      'BP-BLUEPRINT-0681-001 FR-008: essential content reads through the text alternative without video and a refused print points to the on-screen text with no print action offered',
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
    // Without an authorization the notice offers no print action at all.
    expect(find.byKey(const Key('lms-offline-action')), findsNothing);
    expect(
      find.textContaining(RegExp('print', caseSensitive: false)),
      findsOneWidget,
    );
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

  test(
      'BP-BLUEPRINT-0672-001 BP-BLUEPRINT-0678-001 FR-012 NOT_PROVEN (the client enforces no per-principal or per-device rate limit and no per-partition storage bound; it renders the server 429 code and stores whatever the server sends): repeated preloads are never self-limited and a page above the descriptor byte bound is still stored',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final rows = [
      for (var i = 0; i < 5; i++)
        {'id': 'student-$i', 'name': 'x' * 200},
    ];
    final run = _preload(
      db,
      answer: (path) async => ok(
        _page(_descriptor(maxBytes: 10), students: rows),
        path,
      ),
    );

    // Twelve consecutive preloads each reach the network: there is no
    // client-side hourly cap per principal or device.
    for (var i = 0; i < 12; i++) {
      expect(await run.repo.preload(partition()), isNull);
    }
    expect(run.calls(), 12);
    // The descriptor's per-partition byte bound is 10 bytes, yet every row is
    // stored: the client enforces no storage bound of its own.
    expect(run.world.rows[partition().key]?['students'], hasLength(5));

    // The only rate-limit behaviour is reading the server's 429 code; the
    // client does not retry it or apply a bucket of its own.
    var limitedCalls = 0;
    final limited = _preload(
      db,
      answer: (path) async {
        limitedCalls++;
        throw refusal(
          path,
          429,
          'LMS_OFFLINE.RATE.LIMITED',
          const {'retry_after': 120},
        );
      },
    );
    expect(
      await limited.repo.preload(partition()),
      'LMS_OFFLINE.RATE.LIMITED',
    );
    expect(limitedCalls, 1);

    // The copy for that server code is honest and has a one-second floor.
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
  });
}
