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
import 'package:brightpath/core/offline/pull/preload_byte_budget.dart';
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:brightpath/core/offline/pull/rate_limit_deferral.dart';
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
import 'package:material_ui/material_ui.dart';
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
  String? nextCursor,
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
        'next_cursor': nextCursor,
      },
    };

/// One NestJS throttler answer: 429 with the standard Retry-After header.
DioException _limited(String path, int seconds) => DioException(
      requestOptions: RequestOptions(path: path),
      response: Response(
        requestOptions: RequestOptions(path: path),
        statusCode: 429,
        headers: Headers.fromMap({
          'retry-after': ['$seconds'],
        }),
        data: {
          'success': false,
          'error': {
            'code': 'LMS_OFFLINE.RATE.LIMITED',
            'message': 'Too many requests',
          },
        },
      ),
    );

/// The active lease summary a successful renewal returns.
Map<String, dynamic> _leaseJson(DateTime at) => {
      'lease_id': 'l1',
      'state': 'ACTIVE',
      'issued_at': at.toIso8601String(),
      'expires_at': at.add(const Duration(hours: 8)).toIso8601String(),
      'token': 't',
    };

/// Real Drift stores, the real preload repository and the real lease custody.
/// Only HTTP is faked; the local row projection is the reviewed deny-by-default
/// surface, so the test records those rows instead of inventing a table.
({OfflinePreloadRepository repo, FakeWorld world, int Function() calls})
    _preload(
  AppDatabase db, {
  required Future<Response<dynamic>> Function(String path) answer,
  RateLimitDeferral? rateLimits,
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
        rateLimits: rateLimits,
      ),
      transactions: DriftTransactionRunner(db),
      sink: FakeSink(world),
      fence: fence,
      profileEnabled: true,
      wallClock: () => _preloadNow,
      rateLimits: rateLimits,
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
      'Feature 69 FR-012 (BP-BLUEPRINT-0672-001, BP-BLUEPRINT-0678-001): a 429 with Retry-After defers preload, renewal and pack download per verified principal and registered device, never hot-loops and never drops the lease',
      () async {
    var now = _preloadNow;
    final p = partition();
    final world = FakeWorld();
    final fence = PartitionFence()..activate(p);
    final descriptors = FakeDescriptors(world);
    final ledger = RateLimitDeferral(
      deviceScope: 'device-1',
      wallClock: () => now,
    );
    final sent = <String>[];
    final renewIntents = <String?>[];
    final renewKeys = <String?>[];
    final seedRows = [
      {'id': 's1'},
    ];
    Future<Response<dynamic>> Function(String path) answer =
        (path) async => ok(_page(_descriptor(), students: seedRows), path);

    Future<Response<dynamic>> send(String path) {
      sent.add(path);
      return answer(path);
    }

    final leases = LeaseHolder(
      store: descriptors,
      post: (path, {data, options}) {
        final body = data is Map ? data : const <String, dynamic>{};
        renewIntents.add(body['intent_id'] as String?);
        renewKeys.add(options?.headers?['Idempotency-Key'] as String?);
        return send(path);
      },
      fence: fence,
      profileEnabled: true,
      wallClock: () => now,
      newIntentId: () => 'intent-1',
      rateLimits: ledger,
    );
    final repo = OfflinePreloadRepository(
      get: (path, {queryParameters}) => send(path),
      descriptors: descriptors,
      leases: leases,
      transactions: world,
      sink: FakeSink(world),
      fence: fence,
      profileEnabled: true,
      wallClock: () => now,
      rateLimits: ledger,
    );
    final pull = OfflinePullClient(
      post: (path, {data}) => send(path),
      fence: fence,
      checkpoints: FakeCheckpoints(world),
      descriptors: descriptors,
      transactions: world,
      sink: FakeSink(world),
      profileEnabled: true,
      rateLimits: ledger,
    );

    // A successful preload establishes an admitted lease on this device.
    expect(await repo.preload(p), isNull);
    expect(world.datasets[p.key]!.isLocked, isFalse);
    expect(sent, hasLength(1));

    // The server refuses the next preload with 429 + Retry-After 120.
    answer = (path) async => throw _limited(path, 120);
    expect(await repo.preload(p), reasonRateLimitedDeferred);
    expect(sent, hasLength(2));
    expect(ledger.waitSeconds('user-a'), 120);

    // Inside the window nothing is sent again (no hot loop), and the refusal
    // never reads as lost authority: custody stays active and unlocked.
    expect(await repo.preload(p), reasonRateLimitedDeferred);
    expect(sent, hasLength(2));
    expect(world.datasets[p.key]!.isLocked, isFalse);
    expect(world.datasets[p.key]!.custody!.lease.state, LeaseState.active);

    // A renewal inside the window is deferred without a request and cannot
    // drop the lease.
    expect(await leases.renew(p), RenewOutcome.deferred);
    expect(sent, hasLength(2));
    expect(world.datasets[p.key]!.isLocked, isFalse);

    // A 429 on renewal itself is deferred too; the retry reuses the same
    // intent and Idempotency-Key, so no second renewal intent is created.
    now = now.add(const Duration(seconds: 121));
    expect(await leases.renew(p), RenewOutcome.deferred);
    expect(sent.last, startsWith('/sync/leases/'));
    expect(renewIntents, ['intent-1']);
    expect(renewKeys, ['intent-1']);
    expect(world.datasets[p.key]!.isLocked, isFalse);
    now = now.add(const Duration(seconds: 121));
    answer =
        (path) async => ok({'success': true, 'data': _leaseJson(now)}, path);
    expect(await leases.renew(p), RenewOutcome.renewed);
    expect(renewIntents, ['intent-1', 'intent-1']);
    expect(renewKeys, ['intent-1', 'intent-1']);

    // Package download: its 429 defers the pack pull, sends nothing while the
    // window is open and leaves the checkpoint untouched.
    answer = (path) async => throw _limited(path, 90);
    final beforePull = sent.length;
    expect(await pull.pullOnce(p, ['students']), PullOutcome.deferred);
    expect(sent, hasLength(beforePull + 1));
    expect(world.checkpoints[p.key], isNull);
    expect(await pull.pullOnce(p, ['students']), PullOutcome.deferred);
    expect(sent, hasLength(beforePull + 1));

    // Scoped per verified principal: another principal on this device is not
    // deferred by this principal's 429.
    expect(ledger.waitSeconds('user-b'), isNull);
    final otherPrincipal = partition(principal: 'user-b');
    final otherRows = [
      {'id': 'b1'},
    ];
    fence.activate(otherPrincipal);
    answer = (path) async =>
        ok(_page(_descriptor(), students: otherRows), path);
    expect(await repo.preload(otherPrincipal), isNull);

    // Scoped per registered device: another device registration carries no
    // deadline, and clearing this pair drops it (sign-out / re-registration).
    expect(
      RateLimitDeferral(deviceScope: 'device-2', wallClock: () => now)
          .waitSeconds('user-a'),
      isNull,
    );
    expect(ledger.waitSeconds('user-a'), 90);
    ledger.clear('user-a');
    expect(ledger.waitSeconds('user-a'), isNull);

    // The server's copy for the deferred state is honest about the wait.
    final out = lmsOfflineOutcomeFrom(
      code: reasonRateLimitedDeferred,
      retryAfterSeconds: 120,
    )!;
    expect(out.kind, LmsOfflineOutcomeKind.rateLimited);
    expect(out.recovery, 'Try again in 120 seconds.');
  });

  test(
      'Feature 69 FR-012 (BP-BLUEPRINT-0672-001, BP-BLUEPRINT-0678-001): preload stores no page above the partition byte bound, keeps committed content intact and still defers a 429 without Retry-After',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final p = partition();
    final rows = [
      for (var i = 0; i < 3; i++) {'id': 's$i', 'name': 'x' * 80},
    ];
    final pageBytes =
        rows.map(PreloadByteBudget.bytesOf).reduce((a, b) => a + b);

    // One byte below the page: refused as a whole, nothing stored, and the
    // shortfall is reported instead of a partial package.
    final tooSmall = _preload(
      db,
      answer: (path) async => ok(
        _page(_descriptor(maxBytes: pageBytes - 1), students: rows),
        path,
      ),
    );
    expect(await tooSmall.repo.preload(p), reasonStorageBoundExceeded);
    expect(tooSmall.world.rows[p.key], isNull);
    expect(tooSmall.calls(), 1);

    // Exactly the page fits and is stored.
    final fits = _preload(
      db,
      answer: (path) async => ok(
        _page(_descriptor(maxBytes: pageBytes), students: rows),
        path,
      ),
    );
    expect(await fits.repo.preload(p), isNull);
    expect(fits.world.rows[p.key]?['students'], hasLength(3));
    expect(
      (await DriftDatasetDescriptorStore(db).read(p))?.descriptor?.maxBytes,
      pageBytes,
    );

    // A second page that would cross the bound is refused before any write,
    // so the committed first page stays intact.
    final first = [
      {'id': 'p1', 'name': 'y' * 80},
    ];
    final second = [
      {'id': 'p2', 'name': 'z' * 80},
    ];
    final bound = PreloadByteBudget.bytesOf(first.single) + 1;
    var page = 0;
    final twoPages = _preload(
      db,
      answer: (path) async {
        page++;
        return page == 1
            ? ok(
                _page(
                  _descriptor(maxBytes: bound),
                  students: first,
                  nextCursor: 'c2',
                ),
                path,
              )
            : ok(_page(_descriptor(maxBytes: bound), students: second), path);
      },
    );
    expect(await twoPages.repo.preload(p), reasonStorageBoundExceeded);
    expect(twoPages.calls(), 2);
    expect(twoPages.world.rows[p.key]?['students']?.keys, ['p1']);

    // A 429 without a usable Retry-After still refuses to retry immediately:
    // the bounded fallback defers for 60 s, so a malformed limit answer cannot
    // start a hot loop either.
    final fallback = RateLimitDeferral(wallClock: () => _preloadNow);
    final noHeader = _preload(
      db,
      rateLimits: fallback,
      answer: (path) async => throw DioException(
        requestOptions: RequestOptions(path: path),
        response: Response(
          requestOptions: RequestOptions(path: path),
          statusCode: 429,
        ),
      ),
    );
    expect(await noHeader.repo.preload(p), reasonRateLimitedDeferred);
    expect(fallback.waitSeconds(p.principalId), 60);
    expect(await noHeader.repo.preload(p), reasonRateLimitedDeferred);
    expect(noHeader.calls(), 1);
  });
}
