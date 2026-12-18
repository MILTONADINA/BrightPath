// INV-VERIFY-024-CLASS: Enumerates every Dart file under lib and asserts the conduct purge is called only from the four named custody paths.
// FR-018 (BP-BLUEPRINT-0747-001), native half: conduct drafts live in the
// encrypted Drift partition keyed by principal + tenant + school, the
// emergency-routing prompt is on screen before any draft is saved, and the
// partition (rows AND keys) is purged by each custody trigger through the
// REAL AuthNotifier paths: explicit logout (wipeLocal), user switch
// (hydrateSession), revocation (cold-start rejected refresh in
// restoreCustodySession) and custody change (school change on hydration).
// Device loss has no native signal and is recorded as NOT_PROVEN.

import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/auth_sign_out.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/revocation_tombstone.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/conduct_draft_key_store.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/security/conduct_draft_store.dart';
import 'package:brightpath/features/security/conduct_draft_submission.dart';
import 'package:brightpath/features/security/conduct_report_draft_types.dart';
import 'package:brightpath/features/security/screens/conduct_report_screen.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session, User;

import '../../helpers/fake_secure_storage.dart';
import 'conduct_draft_store_fr018_test.dart' show MemoryKeys;

const _tenant = 'tenant-a';
const _custodyKey = 'sb-fr018-auth-token';
const _secret = 'Learner was hit behind the library at break.';

User _user(String id) => User(
      id: id,
      appMetadata: const {},
      userMetadata: const {},
      aud: 'authenticated',
      createdAt: '2026-11-01T00:00:00Z',
    );

Session _session(String id) => Session(
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      tokenType: 'bearer',
      user: _user(id),
    );

AuthState _signedIn(String principal, [String school = 'school-1']) =>
    AuthState(
      status: AuthStatus.authenticated,
      user: _user(principal),
      tenantId: _tenant,
      tenantTimezone: 'Africa/Nairobi',
      organizationId: school,
      roles: const ['teacher'],
    );

DraftPartition _p(String principal, [String school = 'school-1']) =>
    DraftPartition(principalId: principal, tenantId: _tenant, schoolId: school);

/// AuthNotifier whose only fakes are the initial state, the secure-storage
/// channel and (for logout) the provider sign-out and session.
class _Auth extends AuthNotifier {
  _Auth(this._initial, this._storage, {this.session});
  final AuthState _initial;
  final FlutterSecureStorage _storage;
  final Session? session;

  @override
  AuthState build() => _initial;

  @override
  FlutterSecureStorage get secureStorage => _storage;

  @override
  Session? get currentSession => session;

  @override
  Future<void> providerSignOut() async =>
      throw const SocketException('Network is unreachable');
}

/// Provider refresh outcome: null is an explicit rejection (revocation);
/// [unavailable] is an indeterminate failure (network/locked keystore).
class _Refresh extends NativeSessionRefresh {
  _Refresh(super.storage, {this.unavailable = false})
      : super(persistSessionKey: _custodyKey, authClient: () => null);
  final bool unavailable;

  @override
  Future<String?> refresh() async {
    if (unavailable) throw const SessionRefreshUnavailable();
    return null;
  }
}

class _OfflineApi extends ApiClient {
  _OfflineApi() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async =>
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      );
}

/// Live identity that now places teacher-1 in [school].
class _IdentityApi extends ApiClient {
  _IdentityApi(this.school) : super(storage: FakeSecureStorage());
  final String school;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    final Object body = switch (path) {
      '/auth/roles' => {
          'roles': ['teacher'],
        },
      '/users/me/profile' => {
          'id': 'teacher-1',
          'tenant_id': _tenant,
          'organization_id': school,
        },
      '/organization/config' => {'timezone': 'Africa/Nairobi'},
      _ => throw StateError('unexpected $path'),
    };
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: body as T,
    );
  }
}

void main() {
  late AppDatabase db;
  late MemoryKeys keys;

  setUp(() {
    db = AppDatabase(NativeDatabase.memory());
    keys = MemoryKeys();
  });
  tearDown(() => db.close());

  ConductDraftStore store() =>
      ConductDraftStore(dao: db.conductDraftsDao, keys: keys);

  Future<void> seed(DraftPartition p, String id) async {
    await db.into(db.conductDrafts).insert(
          ConductDraftsCompanion.insert(
            partitionKey: p.key,
            draftId: id,
            principalId: p.principalId,
            tenantId: p.tenantId,
            schoolId: p.schoolId,
            intentId: 'intent-$id',
            schemaVersion: 1,
            ciphertext: Uint8List.fromList(List.filled(40, 1)),
            ciphertextBytes: 40,
          ),
        );
    keys.keys[p.key] = Uint8List(conductDraftKeyBytes);
  }

  Future<List<String>> principals() async => [
        for (final r in await db.select(db.conductDrafts).get()) r.principalId,
      ];

  ProviderContainer container(_Auth auth, {ApiClient? api}) {
    final c = ProviderContainer(
      overrides: [
        authProvider.overrideWith(() => auth),
        appDatabaseProvider.overrideWithValue(db),
        conductDraftKeyStoreProvider.overrideWithValue(keys),
        if (api != null) apiClientProvider.overrideWithValue(api),
      ],
    );
    addTearDown(c.dispose);
    c.read(authProvider);
    return c;
  }

  void installRefresh(FlutterSecureStorage storage, {bool unavailable = false}) =>
      NativeSessionAuthority.installForTesting(
        storage,
        NativeSessionAuthority(
          storage,
          persistSessionKey: _custodyKey,
          activation: NativeCustodyActivation.enabledForTesting,
          authClient: () => null,
          refresher: _Refresh(storage, unavailable: unavailable),
        ),
      );

  group('FR-018 partition', () {
    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): a draft is sealed in the Drift partition keyed by principal + tenant + school', () async {
      final base = _p('teacher-1');
      final variants = {
        base.key,
        _p('teacher-2').key,
        _p('teacher-1', 'school-2').key,
        const DraftPartition(
          principalId: 'teacher-1',
          tenantId: 'tenant-b',
          schoolId: 'school-1',
        ).key,
      };
      expect(variants, hasLength(4));

      await store().saveDraft(
        partition: base,
        draftId: 'd1',
        intentId: 'i1',
        narrative: encodeConductDraft({'narrative': _secret}),
        immediateDanger: false,
      );
      final row = (await db.select(db.conductDrafts).get()).single;
      expect(
        [row.partitionKey, row.principalId, row.tenantId, row.schoolId],
        [base.key, 'teacher-1', _tenant, 'school-1'],
      );
      expect(
        utf8.decode(row.ciphertext, allowMalformed: true),
        isNot(contains('library')),
      );
      expect(keys.keys.keys, [base.key]);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): a cross-principal read returns nothing', () async {
      await store().saveDraft(
        partition: _p('teacher-1'),
        draftId: 'd1',
        intentId: 'i1',
        narrative: encodeConductDraft({'narrative': _secret}),
        immediateDanger: false,
      );
      final other = _p('teacher-2');
      expect(await store().openForSubmission(other, 'd1'), isNull);
      expect(await store().readDrafts(other), isEmpty);
      expect(await db.conductDraftsDao.listForPartition(other.key), isEmpty);
    });
  });

  testWidgets('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): the emergency-routing prompt shows before a draft is saved', (tester) async {
    tester.view.physicalSize = const Size(1080, 2600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(
            () => _Auth(_signedIn('teacher-1'), FakeSecureStorage()),
          ),
          appDatabaseProvider.overrideWithValue(db),
          conductDraftKeyStoreProvider.overrideWithValue(keys),
          conductIntakeGatewayProvider.overrideWithValue(null),
        ],
        child: const MaterialApp(
          home: ConductReportScreen(emergencyContact: 'Safety lead 0700'),
        ),
      ),
    );
    await tester.pumpAndSettle();
    final banner = find.byKey(const Key('conduct-emergency-banner'));
    expect(banner, findsOneWidget);
    expect(
      find.descendant(of: banner, matching: find.textContaining('Safety lead')),
      findsOneWidget,
    );
    final save = find.byKey(const Key('conduct-save-draft'));
    expect(tester.getTopLeft(banner).dy, lessThan(tester.getTopLeft(save).dy));
    final rows = await tester.runAsync(() => db.select(db.conductDrafts).get());
    expect(rows, isEmpty);
    expect(keys.keys, isEmpty);
  });

  group('FR-018 purge triggers through AuthNotifier', () {
    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test) logout: explicit sign-out wipeLocal purges every draft and key', () async {
      FlutterSecureStorage.setMockInitialValues({});
      await seed(_p('teacher-1'), 'a');
      final dir = await Directory.systemTemp.createTemp('fr018-');
      addTearDown(() => dir.delete(recursive: true));
      final c = ProviderContainer(
        overrides: [
          authProvider.overrideWith(
            () => _Auth(
              _signedIn('teacher-1'),
              appSecureStorage,
              session: _session('teacher-1'),
            ),
          ),
          appDatabaseProvider.overrideWithValue(db),
          conductDraftKeyStoreProvider.overrideWithValue(keys),
          syncQueueProvider.overrideWithValue(
            driftSyncQueue(db, legacyStorage: appSecureStorage),
          ),
          revocationTombstoneStoreProvider
              .overrideWithValue(RevocationTombstoneStore(() async => dir)),
        ],
      );
      addTearDown(c.dispose);
      c.read(authProvider);
      await c.read(authProvider.notifier).signOut();
      expect(await principals(), isEmpty);
      expect(keys.keys, isEmpty);
      expect(c.read(authProvider).status, AuthStatus.unauthenticated);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test) user switch: hydrating another principal purges the previous principal only', () async {
      await seed(_p('teacher-1'), 'a');
      await seed(_p('teacher-2'), 'b');
      final c = container(
        _Auth(_signedIn('teacher-1'), FakeSecureStorage()),
        api: _OfflineApi(),
      );
      await c.read(authProvider.notifier).hydrateSession(_session('teacher-2'));
      expect(await principals(), ['teacher-2']);
      expect(keys.keys.keys, [_p('teacher-2').key]);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test) revocation: a cold-start rejected refresh purges every draft and key', () async {
      final storage = FakeSecureStorage();
      installRefresh(storage);
      await seed(_p('teacher-1'), 'a');
      final c = container(_Auth(const AuthState(), storage));
      await c.read(authProvider.notifier).restoreCustodySession();
      expect(await principals(), isEmpty);
      expect(keys.keys, isEmpty);
      expect(c.read(authProvider).status, AuthStatus.unauthenticated);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test) revocation: an indeterminate refresh is not revocation and keeps drafts', () async {
      final storage = FakeSecureStorage();
      installRefresh(storage, unavailable: true);
      await seed(_p('teacher-1'), 'a');
      final c = container(_Auth(const AuthState(), storage));
      await c.read(authProvider.notifier).restoreCustodySession();
      expect(await principals(), ['teacher-1']);
      expect(keys.keys.keys, [_p('teacher-1').key]);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test) custody change: a live school change purges every draft and key', () async {
      await seed(_p('teacher-1'), 'a');
      final c = container(
        _Auth(_signedIn('teacher-1'), FakeSecureStorage()),
        api: _IdentityApi('school-2'),
      );
      await c.read(authProvider.notifier).hydrateSession(_session('teacher-1'));
      expect(c.read(authProvider).organizationId, 'school-2');
      expect(await principals(), isEmpty);
      expect(keys.keys, isEmpty);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test) custody change: the same school on refresh keeps the drafts', () async {
      await seed(_p('teacher-1'), 'a');
      final c = container(
        _Auth(_signedIn('teacher-1'), FakeSecureStorage()),
        api: _IdentityApi('school-1'),
      );
      await c.read(authProvider.notifier).hydrateSession(_session('teacher-1'));
      expect(c.read(authProvider).status, AuthStatus.authenticated);
      expect(await principals(), ['teacher-1']);
      expect(keys.keys.keys, [_p('teacher-1').key]);
    });

    test('NOT_PROVEN: BP-BLUEPRINT-0747-001 FR-018 device loss purge: no native lost-device signal exists (no remote-wipe / lost-device event in lib/), so nothing purges on device loss; only sealed ciphertext remains at rest', () {
      // Deny-by-default record: the only conduct purge call sites are the
      // logout, user-switch, revocation and custody-change paths above. A
      // device-loss signal would add a caller here and must bring its test.
      final callers = <String>{};
      final purge = RegExp(
        r'(purgeConductDraftCustody|purgeConductDraftsOfOthers|'
        r'wipeOfflineDataAndConductDrafts)\(',
      );
      final productionSources = Directory('lib').listSync(recursive: true);
      for (final f in productionSources) {
        if (f is! File || !f.path.endsWith('.dart')) continue;
        final src = f.readAsStringSync();
        if (purge.hasMatch(src)) callers.add(f.uri.pathSegments.last);
      }
      expect(callers, {
        'conduct_draft_custody.dart',
        'auth_hydration.dart',
        'auth_session_events.dart',
        'auth_sign_out.dart',
      });
    });
  });
}
