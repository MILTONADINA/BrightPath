// Feature 27 cross-surface rows (BP-MARKETING-OFFLINE-BOUNDARY-001,
// BP-PORTAL-OFFLINE-BOUNDARY-001, BP-PWA-OFFLINE-BOUNDARY-001).
//
// FR-001, FR-002 and US-27.1 are MARKETING rows: the marketing site is a
// Next.js surface with a service worker, a Cache Storage inventory and a
// content-addressed asset manifest. FR-006, FR-007, FR-008 and US-27.2 are
// PORTAL rows: IndexedDB / localStorage / Cache Storage custody, a local
// draft bound to a principal and a retired generic queue. FR-009, FR-010,
// FR-011 and US-27.3 are PWA rows: per-journey IndexedDB partitions, a
// cache/replay inventory and a PWA mode switch.
//
// None of that exists in the Flutter app: `apps/flutter/lib` contains no
// service worker, no Cache Storage, no IndexedDB and no localStorage (it is a
// native app; it has no DOM). The web surfaces own these proofs (the
// marketing and portal lanes), so each row below is NOT_PROVEN and states
// exactly which piece is missing.
//
// What the native app CAN prove for those rows is the shared, device-held
// half of the same boundary, and that is what each test asserts:
//   * the marketing/PWA rows: the native app holds no browser cache at all,
//     and every persistent store it does hold is a partitioned, allowlisted
//     Drift table (never a cache of a navigation, an API response or a
//     private signed file URL);
//   * the portal rows: a native offline record is bound to one principal,
//     tenant and leaf school, is purged on sign-out, and no generic HTTP
//     mutation is ever queued or replayed.
//
// Every title names the requirement id and the row label, so the row is
// labelled honestly by title alone.

import 'dart:io';

import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import 'package:brightpath/core/auth/auth_offline_wipe.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/offline_operation_record.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_entries.dart';

import '../../helpers/fake_secure_storage.dart';

const _marketing = 'BP-MARKETING-OFFLINE-BOUNDARY-001';
const _portal = 'BP-PORTAL-OFFLINE-BOUNDARY-001';
const _pwa = 'BP-PWA-OFFLINE-BOUNDARY-001';

/// Every Dart source file of the native app, excluding generated code.
List<File> _nativeSources() {
  final lib = Directory('lib');
  if (!lib.existsSync()) {
    throw StateError(
      'apps/flutter/lib not found; run this test from apps/flutter',
    );
  }
  return lib
      .listSync(recursive: true)
      .whereType<File>()
      .where((f) => f.path.endsWith('.dart'))
      .where((f) => !f.path.endsWith('.g.dart'))
      .where((f) => !f.path.endsWith('.freezed.dart'))
      .toList();
}

/// Strips line comments and block comments from Dart source, so a prose
/// mention of a browser API is not read as a call site.
String _stripComments(String source) => source
    .replaceAll(RegExp(r'/\*[\s\S]*?\*/'), ' ')
    .split('\n')
    .map((line) => line.replaceAll(RegExp(r'//.*$'), ''))
    .join('\n');

/// The code of every native Dart file, comments removed. Read once per run.
final String _nativeCode = _nativeSources()
    .map((f) => _stripComments(f.readAsStringSync()))
    .join('\n');

/// The native call sites of [pattern], with the file and the matched text.
/// Scans the already-stripped source once per run.
List<String> _nativeCallSites(RegExp pattern) => [
      for (final match in pattern.allMatches(_nativeCode)) match.group(0)!,
    ];

SyncOperation _attendance({
  String id = 'intent-cross-surface-1',
  String owner = 'teacher-a',
  String org = 'org-a',
}) =>
    SyncPayloads.attendanceOp(
      classId: 'class-1',
      date: '2026-11-12',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: 'tenant-a',
      userId: owner,
    ).copyWith(id: id, organizationId: org);

/// An arbitrary HTTP mutation: not a catalogue operation, and carrying a
/// header map that a generic queue would replay.
SyncOperation _arbitrary() => SyncOperation(
      id: 'intent-arbitrary-1',
      type: SyncOperationType.create,
      table: 'api/v1/anything',
      entityId: 'x',
      data: const {
        'headers': {'Authorization': 'Bearer token'},
      },
      tenantId: 'tenant-a',
      userId: 'teacher-a',
      organizationId: 'org-a',
    );

class _FakeAuth extends AuthNotifier {
  _FakeAuth(this._initial);
  final AuthState _initial;

  @override
  AuthState build() => _initial;

  void emit(AuthState next) => state = next;
}

AuthState _signedIn(String principal) => AuthState(
      status: AuthStatus.authenticated,
      user: User(
        id: principal,
        appMetadata: const {},
        userMetadata: const {},
        aud: 'authenticated',
        createdAt: '2026-01-01T00:00:00Z',
      ),
      tenantId: 'tenant-a',
      organizationId: 'org-a',
      tenantTimezone: 'Africa/Nairobi',
      roles: const ['teacher'],
    );

void main() {
  group('feature 27 marketing rows', () {
    test(
      '$_marketing FR-001 NOT_PROVEN (the marketing service worker and its '
      'content-addressed asset manifest live in apps/marketing, not in the '
      'native app): the native app holds no browser cache of any kind',
      () {
        final sources = _nativeSources();
        expect(sources, isNotEmpty, reason: 'the native lib must be readable');
        // A native app has no browser cache: no Cache Storage, no IndexedDB
        // and no service worker can exist in its code.
        for (final browserApi in [
          RegExp(r'\bindexedDB\b'),
          RegExp(r'\bserviceWorker\b'),
          RegExp(r'\bcaches\s*\.\s*(open|put|match|delete)\s*\('),
          RegExp(r'\bCacheStorage\b'),
          RegExp(r'\bwindow\s*\.\s*localStorage\b'),
        ]) {
          expect(
            _nativeCallSites(browserApi),
            isEmpty,
            reason: 'a native app has no browser cache: $browserApi',
          );
        }
        // No DOM library is linked, so no Cache Storage / IndexedDB code can
        // exist at all.
        final code = _nativeCode;
        expect(code, isNot(contains("import 'dart:html'")));
        expect(code, isNot(contains("import 'dart:js'")));
        expect(code, isNot(contains("import 'package:web")));
      },
    );

    test(
      '$_marketing FR-002 NOT_PROVEN (the marketing no-store and '
      'incidental-URL cache exclusion are proved by the marketing Playwright '
      'lane, not by the native app): the native app never stores a response '
      'body, a header or a token',
      () async {
        final db = AppDatabase(NativeDatabase.memory());
        addTearDown(db.close);
        final store = SyncQueueDriftStore(
          database: db,
          legacyStorage: FakeSecureStorage(),
          mayReplay: (_) => true,
          clock: () => DateTime.utc(2026, 11, 20, 9),
        );
        await store.persist([_attendance()]);
        final rows = await db.offlineOperationRecordsDao.allRecords();
        expect(rows, hasLength(1));

        // The stored record carries only allowlisted fields: no header map, no
        // raw body and no token.
        final payload = rows.single.payloadFields;
        expect(payload, isNot(contains('Authorization')));
        expect(payload, isNot(contains('Bearer')));
        expect(payload, isNot(contains('headers')));

        // The table itself has no column that could hold a raw body, a header
        // or a token.
        final columns = {
          for (final column in db.offlineOperationRecords.$columns) column.name,
        };
        for (final forbidden in ['data', 'body', 'headers', 'token', 'url']) {
          expect(columns, isNot(contains(forbidden)), reason: forbidden);
        }
      },
    );

    test(
      '$_marketing US-27.1 NOT_PROVEN (the marketing Cache Storage inventory '
      'and manifest-asset assertion is a browser-lane proof; the native app '
      'has no Cache Storage): no native store keeps a public web asset',
      () {
        expect(_nativeCallSites(RegExp(r'\bserviceWorker\b')), isEmpty);
        expect(_nativeCallSites(RegExp(r'\bindexedDB\b')), isEmpty);
        // The native app's persistent stores are Drift tables; nothing under
        // lib/ is a web-asset cache.
        expect(_nativeCode, isNot(contains('_next/static')));
      },
    );
  });

  group('feature 27 portal rows', () {
    test(
      '$_portal FR-006 NOT_PROVEN (the portal custody approval and its '
      'IndexedDB / localStorage / Cache Storage inventory are proved by the '
      'portal Vitest lane): the native app keeps no business data outside an '
      'allowlisted, owner-bound record',
      () async {
        final db = AppDatabase(NativeDatabase.memory());
        addTearDown(db.close);
        final queue = SyncQueueManager(
          persistence: SyncQueueDriftStore(
            database: db,
            legacyStorage: FakeSecureStorage(),
            mayReplay: (_) => true,
            clock: () => DateTime.utc(2026, 11, 20, 9),
          ),
          lock: SyncQueueLock(database: db),
        );
        await queue.init();
        await queue.enqueue(_attendance());
        final rows = await db.offlineOperationRecordsDao.allRecords();
        expect(rows, hasLength(1));
        // The one stored business-data row is scoped to its owner, tenant and
        // leaf school; nothing else in the store is unscoped.
        expect(rows.single.ownerPrincipal, 'teacher-a');
        expect(rows.single.tenantId, 'tenant-a');
        expect(rows.single.organizationId, 'org-a');
      },
    );

    test(
      '$_portal FR-007 NOT_PROVEN (the approved portal draft, its "saved on '
      'this device only" label and its principal binding are portal-owned '
      'code): the native equivalent is purged on sign-out and a second '
      'principal never sees the first principal\'s record',
      () async {
        final db = AppDatabase(NativeDatabase.memory());
        addTearDown(db.close);
        final queue = SyncQueueManager(
          persistence: SyncQueueDriftStore(
            database: db,
            legacyStorage: FakeSecureStorage(),
            mayReplay: (_) => true,
            clock: () => DateTime.utc(2026, 11, 20, 9),
          ),
          lock: SyncQueueLock(database: db),
        );
        await queue.init();
        await queue.enqueue(_attendance(id: 'mine'));
        await queue.enqueue(
          _attendance(id: 'theirs', owner: 'teacher-b')
              .copyWith(entityId: 'e-b'),
        );
        expect(await db.offlineOperationRecordsDao.allRecords(), hasLength(2));

        // An explicit sign-out purges only the signed-out owner's records.
        final container = ProviderContainer(
          overrides: [
            appDatabaseProvider.overrideWithValue(db),
            syncQueueProvider.overrideWithValue(queue),
            authProvider.overrideWith(() => _FakeAuth(_signedIn('teacher-a'))),
          ],
        );
        addTearDown(container.dispose);
        await container.read(_purgeProvider)();
        final rows = await db.offlineOperationRecordsDao.allRecords();
        expect(rows.map((r) => r.intentId), ['theirs']);
        expect(rows.single.ownerPrincipal, 'teacher-b');
      },
    );

    test(
      '$_portal FR-008 NOT_PROVEN (the portal generic offline queue, its '
      'header-bearing stored entries and the stale service worker are '
      'portal-owned and retired there): the native app queues no arbitrary '
      'HTTP request and replays no stored header',
      () async {
        final db = AppDatabase(NativeDatabase.memory());
        addTearDown(db.close);
        final store = SyncQueueDriftStore(
          database: db,
          legacyStorage: FakeSecureStorage(),
          mayReplay: (_) => true,
          clock: () => DateTime.utc(2026, 11, 20, 9),
        );
        // An arbitrary HTTP mutation is refused before anything is written:
        // the whole generation is refused, so the store stays empty.
        await expectLater(
          store.persist([_attendance(), _arbitrary()]),
          throwsA(isA<OfflineRecordNotAllowlisted>()),
        );
        expect(await db.offlineOperationRecordsDao.allRecords(), isEmpty);

        // The allowlisted record on its own is stored, and no stored row holds
        // the refused header map.
        await store.persist([_attendance()]);
        final rows = await db.offlineOperationRecordsDao.allRecords();
        expect(rows, hasLength(1));
        expect(
          rows.single.catalogueOperationId,
          NativeCatalogueOperation.attendanceCommit,
        );
        expect(rows.single.payloadFields, isNot(contains('Bearer')));
      },
    );

    test(
      '$_portal US-27.2 NOT_PROVEN (the portal offline banner, the "saved on '
      'this device only" chip and the no-replay-after-reconnect rule are '
      'portal-owned screens): the native app states the local-only boundary '
      'in its own copy',
      () {
        const boundary = NativeOfflineBoundary.firstSchoolPortalV1;
        expect(boundary.operations, isEmpty);
        expect(boundary.offlineOperationIds(), isEmpty);
        // Nothing is admitted, so nothing is queued and no local draft exists.
        for (final id in nativeCatalogueOperationIds()) {
          expect(boundary.mayQueue(id), isFalse, reason: id);
        }
      },
    );
  });

  group('feature 27 PWA rows', () {
    test(
      '$_pwa FR-009 NOT_PROVEN (per-journey IndexedDB stores, projection and '
      'intent types and their retention and purge rules are PWA-owned, in '
      'the browser): the native app partitions every store it holds by '
      'principal, tenant and leaf school',
      () async {
        final db = AppDatabase(NativeDatabase.memory());
        addTearDown(db.close);
        final store = SyncQueueDriftStore(
          database: db,
          legacyStorage: FakeSecureStorage(),
          mayReplay: (_) => true,
          clock: () => DateTime.utc(2026, 11, 20, 9),
        );
        await store.persist([
          _attendance(id: 'mine', owner: 'teacher-a', org: 'org-a'),
          _attendance(id: 'theirs', owner: 'teacher-b', org: 'org-b'),
        ]);
        final rows = await db.offlineOperationRecordsDao.allRecords();
        expect(rows, hasLength(2));
        // No store is shared across principals: each row carries its own
        // principal, tenant and school.
        expect(
          {
            for (final r in rows)
              '${r.ownerPrincipal}|${r.tenantId}|${r.organizationId}',
          },
          {'teacher-a|tenant-a|org-a', 'teacher-b|tenant-a|org-b'},
        );
        // The partition is queryable per owner, tenant and school.
        final mine = await db.offlineOperationRecordsDao
            .watchCounts(
              ownerPrincipal: 'teacher-a',
              tenantId: 'tenant-a',
              organizationId: 'org-a',
            )
            .first;
        expect(mine.keys, ['attendance.capture.commit']);
      },
    );

    test(
      '$_pwa FR-010 NOT_PROVEN (the cache and replay inventory, the '
      'admitted-journey filtering and the private signed-URL exclusion are '
      'browser-lane proofs): the native app stores no private file URL and '
      'no generic write',
      () async {
        final db = AppDatabase(NativeDatabase.memory());
        addTearDown(db.close);
        final store = SyncQueueDriftStore(
          database: db,
          legacyStorage: FakeSecureStorage(),
          mayReplay: (_) => true,
          clock: () => DateTime.utc(2026, 11, 20, 9),
        );
        await store.persist([_attendance()]);
        final rows = await db.offlineOperationRecordsDao.allRecords();
        expect(rows, hasLength(1));
        final payload = rows.single.payloadFields;
        // No signed private URL and no storage path is kept in the record.
        expect(payload, isNot(contains('supabase.co')));
        expect(payload, isNot(contains('token=')));
        expect(payload, isNot(contains('bucketPath')));
        expect(payload, isNot(contains('uploadUrl')));
      },
    );

    test(
      '$_pwa FR-011 NOT_PROVEN (the PWA mode switch, the worker '
      'unregistration within one visit and the store purge are browser-owned '
      'code): the native app has no service worker to register or unregister',
      () {
        expect(_nativeCallSites(RegExp(r'\bserviceWorker\b')), isEmpty);
        expect(
          _nativeCallSites(RegExp(r'\bServiceWorkerContainer\b')),
          isEmpty,
        );
        // The native equivalent of "off by default" is the release profile:
        // the compiled boundary admits nothing.
        expect(
          NativeOfflineBoundary.firstSchoolPortalV1.offlineOperationIds(),
          isEmpty,
        );
      },
    );

    test(
      '$_pwa US-27.3 NOT_PROVEN (the per-journey "available offline" badge, '
      'the storage-used indicator and the clear-data control are PWA-owned '
      'screens): the native app shows only the admitted operations and no '
      'other route',
      () {
        // The production Offline-section builder is the native equivalent of
        // the PWA journey inventory: it lists exactly the admitted operations.
        final entries = offlineSectionEntries(
          boundary: NativeOfflineBoundary.firstSchoolPortalV1,
          online: false,
          counts: const {},
        );
        expect(entries, isEmpty);
      },
    );
  });
}

/// Binds [wipeOfflineData] to the container's ref, the way [AuthNotifier] does.
final _purgeProvider = Provider<Future<void> Function()>(
  (ref) => () => wipeOfflineData(ref, purgeOwnerQueue: true),
);
