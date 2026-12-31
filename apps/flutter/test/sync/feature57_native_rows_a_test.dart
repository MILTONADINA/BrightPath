// Native proofs for feature-57 API-sync rows FR-001..FR-007.
//
// Real code under lib/ is exercised: the Drift store on an in-memory or
// file-backed NativeDatabase, the preload repository, lease custody, dataset
// labelling, retained-report custody, the receipt-transfer checkpoint and the
// typed intent store. Faked: the HTTP boundary, the wall clock and the platform
// keystore channel. FR-007 seals with the production default sealer; FR-006
// uses `FakeSealer` only behind a disabled release gate that refuses before any
// seal.
import 'dart:io';

import 'package:brightpath/core/api/file_transfer_capability.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/local_store_key.dart';
import 'package:brightpath/core/offline/intent/intent_author.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_refusal.dart';
import 'package:brightpath/core/offline/intent/intent_release_gate.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:brightpath/core/offline/pull/dataset_label.dart';
import 'package:brightpath/core/offline/pull/drift_pull_stores.dart';
import 'package:brightpath/core/offline/pull/journey_descriptor.dart';
import 'package:brightpath/core/offline/pull/lease_holder.dart';
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_page.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:brightpath/core/offline/pull/pull_stores.dart';
import 'package:brightpath/core/offline/pull/retained_report_client.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/features/offline_preload/data/offline_preload_repository.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/intent/intent_test_support.dart';
import '../core/offline/pull/pull_fakes.dart';
import '../helpers/fake_secure_storage.dart';
import '../helpers/production_intent_sealer.dart';

const _preload = 'BP-OFFLINE-PRELOAD-001';
const _custody = 'BP-OFFLINE-DOCUMENT-CUSTODY-001';
const _admission = 'BP-OFFLINE-JOURNEY-ADMISSION-001';
const _intentReq = 'BP-OFFLINE-INTENT-001';

final _t0 = DateTime.utc(2026, 11, 1, 8);

/// `base_version` is the ISO-8601 server instant of the row the edit was
/// authored against.
const _baseV7 = '2026-11-01T08:00:00.000Z';
const _baseV8 = '2026-11-01T09:00:00.000Z';

DatasetDescriptor _descriptor({
  String status = 'AVAILABLE',
  String completeness = 'COMPLETE',
  List<String> reasons = const [],
  required DateTime observedAt,
  DateTime? expiresAt,
  String leaseState = 'ACTIVE',
}) =>
    DatasetDescriptor.tryParse(
      descriptorJson(
        status: status,
        completeness: completeness,
        reasons: reasons,
        observedAt: observedAt,
        expiresAt: expiresAt,
        leaseState: leaseState,
        leaseExpiresAt: expiresAt,
      ),
    )!;

LeaseHolder _leaseHolder({
  required DatasetDescriptorStore store,
  required PartitionFence fence,
  required DateTime Function() wall,
  MonotonicClock? monotonic,
}) =>
    LeaseHolder(
      store: store,
      post: (path, {data, options}) async => ok(null, path),
      fence: fence,
      profileEnabled: true,
      monotonic: monotonic ?? FakeMonotonic(),
      wallClock: wall,
    );

void main() {
  test(
      '$_preload server-labelled descriptors through the repository: a first-run-offline, partial, gapped, revoked or '
      'expired preload is labelled STALE or UNAVAILABLE with its reason and '
      'never complete or current', () async {
    final db = memoryDb();
    addTearDown(db.close);
    final stores = DriftDatasetDescriptorStore(db);
    final fence = PartitionFence();
    final p = partition();
    fence.activate(p);
    var wall = _t0.add(const Duration(minutes: 30));
    final holder = _leaseHolder(store: stores, fence: fence, wall: () => wall);
    final repo = OfflinePreloadRepository(
      get: (path, {queryParameters}) async => ok(null, path),
      descriptors: stores,
      leases: holder,
      transactions: DriftTransactionRunner(db),
      sink: const DenyingPullPageSink(),
      fence: fence,
      profileEnabled: true,
      wallClock: () => wall,
    );

    // First run with no network and nothing preloaded.
    var label = await repo.label(p, online: false);
    expect(label.state, DatasetDisplayState.unavailable);
    expect(label.reasons, [reasonFirstRunOffline]);
    expect(label.isComplete, isFalse);
    expect(label.observedAt, isNull);

    // Page 3 of 5 failed: the dataset is partial, never complete.
    await holder.observe(
      p,
      _descriptor(
        status: 'UNAVAILABLE',
        completeness: 'PARTIAL',
        reasons: const ['PARTIAL_PAGE'],
        observedAt: _t0,
        expiresAt: _t0.add(const Duration(hours: 8)),
      ),
    );
    label = await repo.label(p, online: true);
    expect(label.state, DatasetDisplayState.unavailable);
    expect(label.reasons, contains('PARTIAL_PAGE'));
    expect(label.isComplete, isFalse);

    // A cursor gap demands a fresh pull; the copy stays stale.
    await holder.observe(
      p,
      _descriptor(
        status: 'STALE',
        completeness: 'PARTIAL',
        reasons: const ['CURSOR_GAP'],
        observedAt: _t0,
        expiresAt: _t0.add(const Duration(hours: 8)),
      ),
    );
    label = await repo.label(p, online: true);
    expect(label.state, DatasetDisplayState.stale);
    expect(label.reasons, ['CURSOR_GAP']);
    expect(label.isComplete, isFalse);

    // A revoked scope locks the cached content on this authenticated
    // observation and is never shown as current.
    await holder.observe(
      p,
      _descriptor(
        status: 'STALE',
        completeness: 'PARTIAL',
        reasons: const ['SCOPE_REVOKED'],
        observedAt: _t0,
        expiresAt: _t0.add(const Duration(hours: 8)),
      ),
    );
    expect((await stores.read(p))!.lockReason, 'SCOPE_REVOKED');
    label = await repo.label(p, online: true);
    expect(label.state, DatasetDisplayState.stale);
    expect(label.reasons, ['SCOPE_REVOKED']);
    expect(label.isComplete, isFalse);

    // A complete page whose lease has run out is stale, not current.
    wall = _t0.add(const Duration(minutes: 30));
    await holder.observe(
      p,
      _descriptor(
        observedAt: _t0,
        expiresAt: _t0.add(const Duration(hours: 2)),
      ),
    );
    wall = _t0.add(const Duration(hours: 3));
    label = await repo.label(p, online: true);
    expect(label.state, DatasetDisplayState.stale);
    expect(label.reasons, contains('LEASE_EXPIRED'));
    expect(label.isComplete, isFalse);
  });

  test(
      '$_preload FR-002: a descriptor missing its schema, queue bound, '
      'revocation policy or reset behaviour prevents preload and queue '
      'activation, while a complete one shows its freshness and device-loss '
      'boundary', () async {
    final db = memoryDb();
    addTearDown(db.close);
    final stores = DriftDatasetDescriptorStore(db);
    final fence = PartitionFence();
    final p = partition();
    fence.activate(p);
    final wall = _t0.add(const Duration(minutes: 30));
    var requests = 0;
    final holder = _leaseHolder(store: stores, fence: fence, wall: () => wall);
    final repo = OfflinePreloadRepository(
      get: (path, {queryParameters}) async {
        requests++;
        return ok(null, path);
      },
      descriptors: stores,
      leases: holder,
      transactions: DriftTransactionRunner(db),
      sink: const DenyingPullPageSink(),
      fence: fence,
      profileEnabled: true,
      wallClock: () => wall,
    );
    await holder.observe(
      p,
      _descriptor(
        observedAt: _t0,
        expiresAt: _t0.add(const Duration(hours: 8)),
      ),
    );
    final stored = await stores.read(p);

    OfflineJourneyDescriptor withFields({
      int? schemaVersion = 1,
      int? queueBound = 1000,
      String? revocationPolicy = 'lock_on_next_authenticated_observation',
      String? resetBehaviour = 'purge_approved_projection_on_logout',
    }) =>
        OfflineJourneyDescriptor(
          journeyId: p.datasetId,
          descriptorVersion: 1,
          schemaVersion: schemaVersion,
          queueBound: queueBound,
          revocationPolicy: revocationPolicy,
          resetBehaviour: resetBehaviour,
          deviceLossBoundary: staffPreloadJourney.deviceLossBoundary,
        );

    final incomplete = <JourneyField, OfflineJourneyDescriptor>{
      JourneyField.schemaVersion: withFields(schemaVersion: null),
      JourneyField.queueBound: withFields(queueBound: null),
      JourneyField.revocationPolicy: withFields(revocationPolicy: ''),
      JourneyField.resetBehaviour: withFields(resetBehaviour: '   '),
    };
    for (final entry in incomplete.entries) {
      expect(
        admitOfflineJourney(entry.value).admitted,
        isFalse,
        reason: entry.key.name,
      );
      final label = labelDataset(
        stored: stored,
        journey: entry.value,
        online: true,
        leaseRefusal: null,
        wallNow: wall,
      );
      expect(
        label.state,
        DatasetDisplayState.unavailable,
        reason: entry.key.name,
      );
      expect(label.reasons, contains('MISSING_${entry.key.name}'));
      expect(label.isComplete, isFalse, reason: entry.key.name);
      expect(label.deviceLossBoundary, isNull, reason: entry.key.name);
    }

    // A journey this build does not admit cannot preload: no request is sent
    // and nothing is stored.
    final unadmitted = partition(dataset: 'new_journey_without_a_contract');
    fence.activate(unadmitted);
    expect(repo.activationRefusal(unadmitted), reasonJourneyNotAdmitted);
    expect(await repo.preload(unadmitted), reasonJourneyNotAdmitted);
    expect(requests, 0);
    expect(await stores.read(unadmitted), isNull);

    // A complete, compatible descriptor displays its observation instant and
    // the declared device-loss boundary.
    fence.activate(p);
    final label = labelDataset(
      stored: stored,
      journey: staffPreloadJourney,
      online: true,
      leaseRefusal: await holder.admit(p),
      wallNow: wall,
    );
    expect(label.state, DatasetDisplayState.completeAsOf);
    expect(label.reasons, isEmpty);
    expect(label.observedAt, _t0);
    expect(label.deviceLossBoundary, staffPreloadJourney.deviceLossBoundary);
  });

  test(
      '$_preload FR-003: revocation or lease expiry locks cached content on '
      'the next authenticated observation, a restart or a clock set back never '
      'prolongs the server lease, and a tenant, school or principal switch '
      'never reveals the prior partition', () async {
    final dir = Directory.systemTemp.createTempSync('bp57_fr003_');
    addTearDown(() => dir.deleteSync(recursive: true));
    final file = File('${dir.path}/pull.sqlite');

    final pA = partition(); // rollback after restart
    final pB = partition(school: 'school-2'); // expiry after restart
    final pC = partition(school: 'school-3'); // revocation
    final pD = partition(school: 'school-5'); // school switch
    final otherSchool = partition(school: 'school-4');
    final otherPrincipal = partition(principal: 'user-b', tenant: 'tenant-2');

    var db = AppDatabase(NativeDatabase(file));
    var stores = DriftDatasetDescriptorStore(db);
    var checkpoints = DriftPullCheckpointStore(db);
    final fence = PartitionFence()..activate(pA);
    final wall = _t0;
    var holder = _leaseHolder(store: stores, fence: fence, wall: () => wall);

    await holder.observe(
      pA,
      _descriptor(
        observedAt: _t0,
        expiresAt: _t0.add(const Duration(hours: 2)),
      ),
    );
    await holder.observe(
      pB,
      _descriptor(
        observedAt: _t0,
        expiresAt: _t0.add(const Duration(hours: 2)),
      ),
    );
    fence.activate(pA);
    expect(await holder.admit(pA), isNull);
    await checkpoints.advance(pA, 'cursor-a');

    // Not yet an authenticated observation of a revocation: the cached
    // content is still admitted, exactly as the spec says an offline client
    // cannot be told of a remote revocation instantly.
    await holder.observe(
      pC,
      _descriptor(
        observedAt: _t0,
        expiresAt: _t0.add(const Duration(hours: 2)),
      ),
    );
    fence.activate(pC);
    expect(await holder.admit(pC), isNull);

    // Restart: the same bytes on disk, a fresh process, a wall clock set back
    // behind an instant this device already observed. Time cannot go
    // backwards, so the lease locks instead of buying time back.
    await db.close();
    db = AppDatabase(NativeDatabase(file));
    stores = DriftDatasetDescriptorStore(db);
    checkpoints = DriftPullCheckpointStore(db);
    holder = _leaseHolder(
      store: stores,
      fence: fence,
      monotonic: FakeMonotonic(),
      wall: () => _t0.subtract(const Duration(days: 30)),
    );
    fence.activate(pA);
    expect(await holder.admit(pA), reasonClockRollback);
    expect((await stores.read(pA))!.isLocked, isTrue);

    // Restart after the server-issued expiry: the lease is spent even though
    // the stored descriptor still says the lease is active.
    fence.activate(pB);
    holder = _leaseHolder(
      store: stores,
      fence: fence,
      wall: () => _t0.add(const Duration(hours: 2, minutes: 1)),
    );
    expect(await holder.admit(pB), 'LEASE_EXPIRED');
    final expiredLabel = labelDataset(
      stored: await stores.read(pB),
      journey: staffPreloadJourney,
      online: true,
      leaseRefusal: 'LEASE_EXPIRED',
      wallNow: _t0.add(const Duration(hours: 2, minutes: 1)),
    );
    expect(expiredLabel.state, DatasetDisplayState.stale);
    expect(expiredLabel.isComplete, isFalse);

    // An authenticated observation of revocation locks immediately.
    await holder.observe(
      pC,
      _descriptor(
        observedAt: _t0,
        expiresAt: _t0.add(const Duration(hours: 2)),
        leaseState: 'REVOKED',
      ),
    );
    fence.activate(pC);
    expect(await holder.admit(pC), 'LEASE_REVOKED');
    final revokedLabel = labelDataset(
      stored: await stores.read(pC),
      journey: staffPreloadJourney,
      online: true,
      leaseRefusal: null,
      wallNow: _t0.add(const Duration(minutes: 5)),
    );
    expect(revokedLabel.state, DatasetDisplayState.stale);
    expect(revokedLabel.reasons, ['LEASE_REVOKED']);
    expect(revokedLabel.isComplete, isFalse);

    // Switching school on the same account locks the old partition instead of
    // showing it as the new school's data.
    await holder.observe(
      pD,
      _descriptor(
        observedAt: _t0,
        expiresAt: _t0.add(const Duration(hours: 4)),
      ),
    );
    fence.activate(pD);
    expect(await holder.admit(pD), isNull);
    await switchActivePartition(
      fence: fence,
      next: otherSchool,
      checkpoints: checkpoints,
      descriptors: stores,
      sink: const DenyingPullPageSink(),
      transactions: DriftTransactionRunner(db),
    );
    expect(await holder.admit(otherSchool), reasonNotPreloaded);
    final lockedOld = await stores.read(pD);
    expect(lockedOld!.lockReason, reasonPartitionFenced);
    expect(
      labelDataset(
        stored: lockedOld,
        journey: staffPreloadJourney,
        online: true,
        leaseRefusal: null,
        wallNow: _t0,
      ).isComplete,
      isFalse,
    );

    // Switching principal purges the prior owner's descriptors and cursor:
    // nothing of the previous partition is readable by the new principal.
    await switchActivePartition(
      fence: fence,
      next: otherPrincipal,
      checkpoints: checkpoints,
      descriptors: stores,
      sink: const DenyingPullPageSink(),
      transactions: DriftTransactionRunner(db),
    );
    expect(await stores.read(pA), isNull);
    expect(await stores.read(pB), isNull);
    expect(await stores.read(pC), isNull);
    expect(await checkpoints.read(pA), isNull);

    await db.close();
  });

  test(
      '$_preload FR-004: the app cache can hold no signed private URL and no '
      'generic queued mutation, and a logout or tenant switch locks or purges '
      'the approved projection', () async {
    // A transfer capability is a bearer held in memory for one attempt: it has
    // no serialisation and its toString never prints the URL, so it cannot
    // reach the cache, a log or an export.
    final capability = TransferCapability(
      url: 'https://storage.example/private/report.pdf?token=secret',
      expiresAt: _t0.add(const Duration(minutes: 15)),
    );
    expect(capability.toString(), contains('TransferCapability'));
    expect(capability.toString(), isNot(contains('secret')));
    expect(capability.toString(), isNot(contains('https')));

    // The only durable transfer state is an opaque reservation reference plus
    // an acknowledged offset; a signed URL or token is refused.
    final checkpoint = TransferCheckpoint.fromJson(const {
      'reservationRef': 'res_4f9c2a71b3',
      'acknowledgedOffset': 10,
      'totalBytes': 100,
      'url': 'https://storage.example/private/report.pdf?token=secret',
      'token': 'secret',
    })!;
    expect(
      checkpoint.toJson().keys,
      unorderedEquals(['reservationRef', 'acknowledgedOffset', 'totalBytes']),
    );
    expect(
      TransferCheckpoint.fromJson(const {
        'reservationRef': 'https://storage.example/x?token=secret',
        'acknowledgedOffset': 0,
        'totalBytes': 10,
      }),
      isNull,
    );

    // The generic table envelope is not a record kind the typed queue can
    // hold: it has no catalogue operation and is refused before any staging.
    final gate = OfflineQueueGate(NativeOfflineBoundary.firstSchoolPortalV1);
    expect(
      () => gate.admit(
        SyncOperation(
          id: 'op-1',
          type: SyncOperationType.create,
          table: 'sync',
          entityId: 'entity-1',
          data: const {'table': 'attendance_records', 'action': 'upsert'},
          tenantId: 'tenant-1',
        ),
      ),
      throwsA(
        isA<OfflineQueueRefused>().having(
          (e) => e.reason,
          'reason',
          OfflineQueueRefusalReason.notInCatalogue,
        ),
      ),
    );

    // Logout and tenant switch act on the real Drift projection: logout locks
    // it and demands a resync; another owner purges it.
    final db = memoryDb();
    addTearDown(db.close);
    final stores = DriftDatasetDescriptorStore(db);
    final checkpoints = DriftPullCheckpointStore(db);
    final fence = PartitionFence();
    final p = partition();
    fence.activate(p);
    final holder = _leaseHolder(
      store: stores,
      fence: fence,
      wall: () => _t0.add(const Duration(minutes: 30)),
    );
    await holder.observe(
      p,
      _descriptor(
        observedAt: _t0,
        expiresAt: _t0.add(const Duration(hours: 8)),
      ),
    );
    await checkpoints.advance(p, 'cursor-a');

    await switchActivePartition(
      fence: fence,
      next: null,
      checkpoints: checkpoints,
      descriptors: stores,
      sink: const DenyingPullPageSink(),
      transactions: DriftTransactionRunner(db),
    );
    expect((await stores.read(p))!.lockReason, reasonPartitionFenced);
    final afterLogout = await checkpoints.read(p);
    expect(afterLogout!.resyncRequired, isTrue);
    expect(afterLogout.cursor, isNull);
    // The locked copy is not shown as the next session's data.
    expect(
      labelDataset(
        stored: await stores.read(p),
        journey: staffPreloadJourney,
        online: true,
        leaseRefusal: null,
        wallNow: _t0.add(const Duration(minutes: 30)),
      ).isComplete,
      isFalse,
    );

    // A tenant switch while signed in purges the prior owner's projection and
    // cursor outright.
    final otherOwner = partition(principal: 'user-b', tenant: 'tenant-2');
    fence.activate(p);
    await switchActivePartition(
      fence: fence,
      next: otherOwner,
      checkpoints: checkpoints,
      descriptors: stores,
      sink: const DenyingPullPageSink(),
      transactions: DriftTransactionRunner(db),
    );
    expect(await stores.read(p), isNull);
    expect(await checkpoints.read(p), isNull);
  });

  test(
      '$_custody FR-005: a retained report shows its as-of identity, locks at '
      'expiry or on revocation, and offline viewing neither renews read '
      'authority nor implies current data', () async {
    const reportId = '3b241101-e2bb-4255-8caf-4136c566a962';
    final storage = FakeSecureStorage();
    final fence = PartitionFence();
    final p = partition();
    fence.activate(p);
    var wall = _t0.add(const Duration(hours: 1));
    var online = true;

    Map<String, dynamic> view({DateTime? expires, bool renewed = false}) => {
          'success': true,
          'data': {
            'reportId': reportId,
            'reportKind': 'class_register',
            'asOfIdentity': 'register@2026-11-01T08:00Z#v3',
            'asOfObservedAt': _t0.toIso8601String(),
            'expiresAt':
                (expires ?? _t0.add(const Duration(days: 2))).toIso8601String(),
            'readAuthority': renewed ? 'RENEWED' : 'NOT_RENEWED',
            'currentDataImplied': false,
          },
        };

    final client = RetainedReportClient(
      get: (path) async => online
          ? ok(view(), path)
          : throw StateError('offline: no network read is allowed'),
      storage: storage,
      fence: fence,
      profileEnabled: true,
      wallClock: () => wall,
    );

    final read = await client.open(p, reportId, online: true);
    expect(read.isVisible, isTrue);
    expect(read.copy!.asOfIdentity, 'register@2026-11-01T08:00Z#v3');
    expect(read.copy!.toJson()['readAuthority'], 'NOT_RENEWED');
    expect(read.copy!.toJson()['currentDataImplied'], isFalse);
    expect(read.offline, isFalse);

    // Viewing it offline uses the retained copy, never the network, and does
    // not move the expiry.
    online = false;
    final offlineRead = await client.open(p, reportId, online: false);
    expect(offlineRead.offline, isTrue);
    expect(offlineRead.copy!.expiresAt, _t0.add(const Duration(days: 2)));
    expect(offlineRead.copy!.asOfIdentity, 'register@2026-11-01T08:00Z#v3');

    // At expiry it locks and the copy is purged.
    wall = _t0.add(const Duration(days: 3));
    final expired = await client.open(p, reportId, online: false);
    expect(expired.isVisible, isFalse);
    expect(expired.lockReason, 'REPORT_EXPIRED');
    wall = _t0.add(const Duration(hours: 2));
    expect(
      (await client.open(p, reportId, online: false)).lockReason,
      'NOT_RETAINED',
    );

    // An authenticated revocation purges it too; nothing is readable after.
    wall = _t0.add(const Duration(hours: 1));
    online = true;
    expect((await client.open(p, reportId, online: true)).isVisible, isTrue);
    final revokedClient = RetainedReportClient(
      get: (path) async => throw refusal(path, 403, 'SYNC.REPORT.REVOKED'),
      storage: storage,
      fence: fence,
      profileEnabled: true,
      wallClock: () => wall,
    );
    final revoked = await revokedClient.open(p, reportId, online: true);
    expect(revoked.isVisible, isFalse);
    expect(revoked.lockReason, 'SYNC.REPORT.REVOKED');
    expect(
      (await revokedClient.open(p, reportId, online: false)).isVisible,
      isFalse,
    );

    // A server view that claims renewed authority is refused, not shown.
    final renewedClient = RetainedReportClient(
      get: (path) async => ok(view(renewed: true), path),
      storage: storage,
      fence: fence,
      profileEnabled: true,
      wallClock: () => wall,
    );
    final renewed = await renewedClient.open(p, reportId, online: true);
    expect(renewed.isVisible, isFalse);
    expect(renewed.lockReason, 'REPORT_UNREADABLE');
  });

  test(
      '$_admission FR-006: a route or native command added without its own '
      'journey contract enables no offline behaviour and stores nothing',
      () async {
    // The shipped profile admits no operation on native at all: nothing is
    // queued offline and no catalogue command becomes offline-capable.
    const boundary = NativeOfflineBoundary.firstSchoolPortalV1;
    expect(boundary.offlineOperationIds(), isEmpty);
    for (final operationId in nativeCatalogueOperationIds()) {
      expect(boundary.mayQueue(operationId), isFalse, reason: operationId);
    }

    // A catalogue command the profile does not admit is refused before any
    // local staging, even though its record kind is known.
    final queueGate = OfflineQueueGate(boundary);
    expect(
      () => queueGate.admit(
        SyncOperation(
          id: 'op-attendance',
          type: SyncOperationType.create,
          table: 'attendance_records',
          entityId: recordA,
          data: attendancePayload(),
          tenantId: 'tenant-1',
          userId: 'teacher-a',
          organizationId: 'school-1',
        ),
      ),
      throwsA(
        isA<OfflineQueueRefused>()
            .having(
              (e) => e.reason,
              'reason',
              OfflineQueueRefusalReason.notAdmitted,
            )
            .having(
              (e) => e.catalogueOperationId,
              'catalogueOperationId',
              'attendance.capture.commit',
            ),
      ),
    );

    // A command that has no catalogue/journey contract at all is refused as
    // unknown, never queued under a guessed contract.
    expect(
      () => queueGate.admit(
        SyncOperation(
          id: 'op-new',
          type: SyncOperationType.create,
          table: 'library_loans',
          entityId: recordA,
          data: const {'book_id': recordB},
          tenantId: 'tenant-1',
          userId: 'teacher-a',
          organizationId: 'school-1',
        ),
      ),
      throwsA(
        isA<OfflineQueueRefused>().having(
          (e) => e.reason,
          'reason',
          OfflineQueueRefusalReason.notInCatalogue,
        ),
      ),
    );

    // The typed intent path refuses the same command with the release gate
    // still disabled, and the real Drift store holds no row afterwards.
    final db = memoryDb();
    addTearDown(db.close);
    final store = IntentStore(db, FakeSealer(), clock: () => 1000);
    final author =
        IntentAuthor(store: store, gate: const IntentReleaseGate.disabled());
    await expectLater(
      author.author(
        partition: partitionA,
        operationId: 'attendance_records.upsert',
        recordId: recordA,
        payload: attendancePayload(),
      ),
      throwsA(
        isA<IntentRefusal>().having(
          (e) => e.reason,
          'reason',
          IntentRefusalReason.releaseProfileDisabled,
        ),
      ),
    );
    expect(await db.select(db.offlineIntents).get(), isEmpty);
  });

  test(
      '$_intentReq FR-007: a supported mutation is retained atomically with a '
      'stable intent id and scope before the UI may say queued, keeps that '
      'identity across restart, and a transport request id never becomes its '
      'identity', () async {
    final sealer = await productionIntentSealer();
    final dir = Directory.systemTemp.createTempSync('bp57_fr007_');
    addTearDown(() => dir.deleteSync(recursive: true));
    final file = File('${dir.path}/intents.sqlite');
    const now = 1000;

    var db = AppDatabase(NativeDatabase(file));
    var store = IntentStore(db, sealer, clock: () => now);
    var author = IntentAuthor(store: store, gate: gateAll);

    final first = await author.author(
      partition: partitionA,
      operationId: 'attendance_records.upsert',
      recordId: recordA,
      payload: attendancePayload(),
      baseVersion: _baseV7,
    );

    // The committed row already exists when author() returns (one row, one
    // identity, the exact scope, catalogue operation and base version).
    final rows = await db.select(db.offlineIntents).get();
    expect(rows, hasLength(1));
    expect(rows.single.intentId, first.intentId);
    expect(rows.single.operationId, 'attendance_records.upsert');
    expect(rows.single.principalId, partitionA.principalId);
    expect(rows.single.tenantId, partitionA.tenantId);
    expect(rows.single.schoolId, partitionA.schoolId);
    expect(rows.single.baseVersion, _baseV7);
    expect(rows.single.state, IntentState.queued.name);
    // At rest the request is ciphertext, not the roster.
    expect(rows.single.sealedRequest, isNot(contains(studentA)));
    expect(rows.single.sealedRequest, isNot(contains('present')));

    // A transport request id is not an identity field: the key is derived from
    // the intent id and the wire record carries no request id.
    expect(first.idempotencyKey, 'intent:${first.intentId}');
    expect(first.toWire().containsKey('request_id'), isFalse);

    // A dependent intent keeps its base and dependency versions.
    final dependent = await author.author(
      partition: partitionA,
      operationId: 'attendance_records.upsert',
      recordId: recordB,
      payload: attendancePayload(status: 'absent'),
      baseVersion: _baseV8,
      dependencies: [first.intentId],
    );
    expect(dependent.dependencies, [first.intentId]);

    // A duplicate gesture collapses onto the same visible intent.
    final duplicate = await author.author(
      partition: partitionA,
      operationId: 'attendance_records.upsert',
      recordId: recordA,
      payload: attendancePayload(),
      baseVersion: _baseV7,
    );
    expect(duplicate.intentId, first.intentId);
    expect(await db.select(db.offlineIntents).get(), hasLength(2));

    // Process death: reopen the same bytes in a new database and store. The
    // identity, key, digest, sequence, base and dependency versions are
    // unchanged.
    // Schema migration: the file is stamped as schema 8, the first version
    // with typed intents, so the reopen below runs the real upgrade steps.
    await db.customStatement('PRAGMA user_version = 8');
    await db.close();
    db = AppDatabase(NativeDatabase(file));
    store = IntentStore(db, resolveProductionSealer(), clock: () => now);
    author = IntentAuthor(store: store, gate: gateAll);
    final restored = await store.load(partitionA);
    final version = await db.customSelect('PRAGMA user_version').getSingle();
    expect(version.data.values.single, db.schemaVersion);
    expect(restored.locked, isEmpty);
    expect(restored.intents, hasLength(2));
    expect(restored.intents.first.intentId, first.intentId);
    expect(restored.intents.first.idempotencyKey, first.idempotencyKey);
    expect(restored.intents.first.semanticDigest, first.semanticDigest);
    expect(restored.intents.first.sequence, first.sequence);
    expect(restored.intents.first.baseVersion, _baseV7);
    expect(restored.intents.last.intentId, dependent.intentId);
    expect(restored.intents.last.dependencies, [first.intentId]);
    expect(restored.intents.last.baseVersion, _baseV8);

    // Another principal, or the same one in another school, cannot open the
    // rows even if their partition columns are rewritten: they stay, locked.
    await db.customStatement(
      "UPDATE offline_intents SET school_id = 'school-2' WHERE record_id = ?",
      [recordB],
    );
    final moved = await store.load(partitionOtherSchool);
    expect(moved.intents, isEmpty);
    expect(moved.locked.single.reason, 'seal');
    await db.customStatement(
      "UPDATE offline_intents SET school_id = 'school-1' WHERE record_id = ?",
      [recordB],
    );
    expect((await store.load(partitionA)).locked, isEmpty);

    // A changed ciphertext does not authenticate: locked and kept.
    final sealed = (await db.select(db.offlineIntents).get())
        .singleWhere((row) => row.recordId == recordB)
        .sealedRequest;
    final at = sealed.length ~/ 2;
    final changed =
        sealed.replaceRange(at, at + 1, sealed[at] == 'A' ? 'B' : 'A');
    const setSealed =
        'UPDATE offline_intents SET sealed_request = ? WHERE record_id = ?';
    await db.customStatement(setSealed, [changed, recordB]);
    final tampered = await store.load(partitionA);
    expect(tampered.intents.single.recordId, recordA);
    expect(tampered.locked.single.reason, 'seal');
    expect(await db.select(db.offlineIntents).get(), hasLength(2));
    await db.customStatement(setSealed, [sealed, recordB]);

    // A lost key refuses before anything is written, never makes a new key,
    // and the two retained intents stay, locked.
    final custodian = SecureLocalStoreKeyCustodian();
    await custodian.delete();
    // The sealer reads the key once per database open (BM-205), so the loss
    // is met at the next open.
    await db.close();
    db = AppDatabase(NativeDatabase(file));
    final noKey = IntentStore(db, sealer, clock: () => now);
    await expectLater(
      IntentAuthor(store: noKey, gate: gateAll).author(
        partition: partitionA,
        operationId: 'attendance_records.upsert',
        recordId: classA,
        payload: attendancePayload(status: 'late'),
      ),
      throwsA(
        isA<IntentRefusal>().having(
          (e) => e.reason,
          'reason',
          IntentRefusalReason.sealUnavailable,
        ),
      ),
    );
    expect(await db.select(db.offlineIntents).get(), hasLength(2));
    expect(await custodian.read(), isNull);
    expect((await noKey.load(partitionA)).locked, hasLength(2));
    // A replaced key opens nothing either.
    await custodian.createVerified();
    expect((await noKey.load(partitionA)).locked, hasLength(2));
    await db.customStatement('DELETE FROM offline_intents');
    store = IntentStore(db, sealer, clock: () => now);
    author = IntentAuthor(store: store, gate: gateAll);
    final kept = await author.author(
      partition: partitionA,
      operationId: 'attendance_records.upsert',
      recordId: recordA,
      payload: attendancePayload(),
    );
    final keptDependent = await author.author(
      partition: partitionA,
      operationId: 'attendance_records.upsert',
      recordId: recordB,
      payload: attendancePayload(status: 'absent'),
      dependencies: [kept.intentId],
    );

    // Storage pressure on the atomic write refuses explicitly too, and the
    // restart afterwards still shows exactly the two retained intents.
    await db.close();
    await expectLater(
      author.author(
        partition: partitionA,
        operationId: 'attendance_records.upsert',
        recordId: studentA,
        payload: attendancePayload(status: 'late'),
      ),
      throwsA(
        isA<IntentRefusal>().having(
          (e) => e.reason,
          'reason',
          IntentRefusalReason.storageFailure,
        ),
      ),
    );
    db = AppDatabase(NativeDatabase(file));
    store = IntentStore(db, sealer, clock: () => now);
    final afterPressure = await store.load(partitionA);
    expect(afterPressure.intents, hasLength(2));
    expect(afterPressure.intents.first.intentId, kept.intentId);
    expect(afterPressure.intents.last.intentId, keptDependent.intentId);
    await db.close();
  });
}
