// Feature 42 FR-015 (BP-SESSION-REVOKE-001), native side.
//
// Revocation itself is a durable BACKEND transition; what a device can be held
// to is how it observes that decision and what it refuses to do before and
// after. This file drives the real native code for every clause that lives in
// apps/flutter/lib:
//   * the protected request boundary and the event poll share the real
//     ApiClient/AuthInterceptor transport, so a terminal revocation response
//     destroys the local credential and the sync fence at that boundary;
//   * a verification outage, a lost response, a partial storage failure and
//     concurrent rotation of the one adapter entry leave one current chain or
//     an explicit unavailable state instead of a silent sign-out;
//   * the offline authorization lease and the pull lease apply the idle /
//     absolute / clock-skew / rollback limits, so a positive local cache or a
//     moved clock cannot renew authority;
//   * the durable outbox refuses replay under another partition/profile and
//     locks (rather than drops) the intent when the entitlement, the profile
//     relationship or the provider gate is revoked.
// Network and the clock are the only fakes.
//
// What remains outside this surface is named in the row title below.
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_isolate_mutex.dart';
import 'package:brightpath/core/auth/native_session_lock.dart';
import 'package:brightpath/core/auth/offline_identity_lease.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/secure_supabase_local_storage.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/pull/authorization_lease.dart';
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart'
    show LeaseState, LeaseSummary, reasonClockRollback;
import 'package:brightpath/core/offline/typed_operation_record.dart';
import 'package:brightpath/core/realtime/durable_event_feed.dart';
import 'package:brightpath/features/offline_outbox/outbox_store_setup.dart';
import 'package:brightpath/offline/offline_envelope_contract.dart'
    show OfflinePartition;
import 'package:brightpath/offline/revoked_entitlement_replay.dart'
    show ReplayFacts;
import 'package:brightpath/offline/typed_outbox_drain.dart';
import 'package:brightpath/offline/typed_outbox_sender.dart'
    show TypedPostResult, classifyTypedResult;
import 'package:brightpath/offline/typed_outbox_store.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/auth/native_custody_test_support.dart'
    show custodyKey, FakeProviderSdk, FakeTokenEndpoint, foregroundAuthority;
import '../helpers/fake_secure_storage.dart';

const _req = 'BP-SESSION-REVOKE-001';
const _op = 'attendance.capture.commit';
const _intent = '4c1d7a52-90ce-4b1f-8f33-6d2a1e0b7c11';
const _otherIntent = '9f0b3c6d-2e41-4f5a-b7c8-1d2e3f405162';
const _narrowedIntent = '1b7f2c4d-8a90-4e21-9c33-5d6e7f809a11';
const _closedGateIntent = '2c8a3d5e-9b01-4f32-8d44-6e7f8091ab22';
const _interruptedIntent = '3d9b4e6f-0c12-4a43-9e55-7f8091a2bc33';
const _partition = OfflinePartition(
  principalId: 'teacher-1',
  tenantId: 'tenant-1',
  schoolId: 'school-1',
  schemaProfileVersion: 'schema-1',
);

/// The backend's explicit revocation decision, as the device sees it on a
/// protected boundary after a successful refresh.
const _signedOutMessage =
    'This session has been signed out. Please sign in again.';

/// A profile/session verification outage. A 401 carrying this message proves
/// nothing about revocation and must not destroy local identity.
const _verificationOutage = 'Unable to verify account. Please try again later.';

/// A record the device authored while the session was still current.
OutboxOperationRecord _authored([
  String intentId = _intent,
  String schemaProfileVersion = 'schema-1',
  OutboxState state = OutboxState.pending,
]) =>
    OutboxOperationRecord(
      intentId: intentId,
      catalogueOperationId: _op,
      idempotencyKey: boundIdempotencyKey(_op, intentId),
      principalId: _partition.principalId,
      tenantId: _partition.tenantId,
      schoolId: _partition.schoolId,
      schemaProfileVersion: schemaProfileVersion,
      authoredAt: DateTime.utc(2026, 11, 20, 9),
      payload: const {'status': 'present'},
      state: state,
    );

/// Entitlement and profile revoked after the intent was queued.
const _revoked = ReplayFacts(
  entitlementValid: false,
  profileValid: true,
  providerGateOpen: true,
  withinCompatibilityWindow: true,
);

/// The same facts read again later, after revocation (never restores access).
const _restored = ReplayFacts(
  entitlementValid: true,
  profileValid: true,
  providerGateOpen: true,
  withinCompatibilityWindow: true,
);

/// A relationship narrowed after authorization, as the server reports it.
const _narrowed = ReplayFacts(
  entitlementValid: true,
  profileValid: false,
  providerGateOpen: true,
  withinCompatibilityWindow: true,
);

/// The provider gate closed for this operation (also a revocation class).
const _gateClosed = ReplayFacts(
  entitlementValid: true,
  profileValid: true,
  providerGateOpen: false,
  withinCompatibilityWindow: true,
);

typedef _Responder = FutureOr<ResponseBody> Function(RequestOptions options);

/// Fake HTTP only: records every request the real transport actually made.
class _RecordingAdapter implements HttpClientAdapter {
  _RecordingAdapter(this._respond);

  final _Responder _respond;
  final List<RequestOptions> requests = [];

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    return _respond(options);
  }
}

ResponseBody _errorBody(int status, String message) => ResponseBody.fromString(
      jsonEncode({
        'success': false,
        'error': {'code': 'UNAUTHORIZED', 'message': message},
      }),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );

class _Session {
  _Session(this.storage, this.sdk);

  final FakeSecureStorage storage;
  final FakeProviderSdk sdk;
}

/// A signed-in native install: the SDK owns the adapter entry exactly as in
/// production, so revocation clears a credential that really exists.
Future<_Session> _signedInSession() async {
  final storage = FakeSecureStorage();
  final sdk = FakeProviderSdk(
    SecureSupabaseLocalStorage(
      persistSessionKey: custodyKey,
      secureStorage: storage,
    ),
  );
  await sdk.signIn();
  storage
    ..seed(syncUserIdKey, 'teacher-1')
    ..seed(syncTenantIdKey, 'tenant-1');
  return _Session(storage, sdk);
}

/// One background isolate (or a stale instance): no SDK, same platform storage.
NativeSessionAuthority _background(
  FlutterSecureStorage storage,
  HttpClientAdapter adapter, {
  NativeSessionLock? lock,
}) =>
    NativeSessionAuthority(
      storage,
      lock: lock,
      persistSessionKey: custodyKey,
      activation: NativeCustodyActivation.enabledForTesting,
      authClient: () => null,
      refresher: NativeSessionRefresh(
        storage,
        persistSessionKey: custodyKey,
        authClient: () => null,
        transport: Dio()..httpClientAdapter = adapter,
      ),
    );

class _MemoryCursor implements EventCursorStore {
  String? _cursor;

  @override
  Future<String?> read() async => _cursor;

  @override
  Future<void> write(String cursor) async => _cursor = cursor;
}

class _OutboxFixture {
  _OutboxFixture(this.db, this.store);

  final AppDatabase db;
  final DriftTypedOutboxStore store;
}

Future<_OutboxFixture> _openOutbox() async {
  final db = AppDatabase(NativeDatabase.memory());
  await ensureOperationOutboxTable(db);
  return _OutboxFixture(db, DriftTypedOutboxStore(db));
}

/// Storage whose rotation write is silently dropped (a partially failed
/// keychain write): the old chain must survive and the rotation must not be
/// reported as current.
class _DroppingWrites extends FakeSecureStorage {
  @override
  Future<void> write({
    required String key,
    required String? value,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {}
}

/// Storage whose rotation write throws outright.
class _FailingWrites extends FakeSecureStorage {
  @override
  Future<void> write({
    required String key,
    required String? value,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async =>
      throw StateError('secure storage write failed');
}

/// Another engine rotates the shared adapter entry while this request is out.
class _RotatingElsewhere implements HttpClientAdapter {
  _RotatingElsewhere(this._rotate);

  final Future<void> Function() _rotate;
  int calls = 0;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    calls++;
    await _rotate();
    return ResponseBody.fromString(
      jsonEncode({
        'access_token': 'at-stale-REUSABLE',
        'refresh_token': 'rt-stale',
        'token_type': 'bearer',
      }),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

/// The provider committed the rotation but the response never arrived.
class _LostResponse implements HttpClientAdapter {
  int calls = 0;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    calls++;
    throw DioException(
      requestOptions: options,
      type: DioExceptionType.receiveTimeout,
    );
  }
}

/// The provider is unreachable before any rotation can happen.
class _ProviderOutage implements HttpClientAdapter {
  int calls = 0;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    calls++;
    throw DioException(
      requestOptions: options,
      type: DioExceptionType.connectionError,
    );
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() => SharedPreferences.setMockInitialValues({}));

  test(
    '$_req FR-015 NOT_PROVEN (the durable backend transition across other '
    'sessions, device registrations and disposable instances; FCM push '
    'registration; server-issued session fixation and stolen-handle authority; '
    'the configured idle/absolute/access policy and its server-side skew; '
    'ambiguous provider-logout reconciliation): revocation observed at the '
    'offline replay boundary locks the durable intent, sends nothing and '
    'survives a later valid entitlement',
    () async {
      final fx = await _openOutbox();
      addTearDown(fx.db.close);
      final store = fx.store;
      await store.insert(_authored());

      final sent = <String>[];
      var attempts = 0;
      var facts = _revoked;
      final drain = TypedOutboxDrain(
        store: store,
        post: (key, body) async {
          attempts++;
          sent.add(key);
          return const TypedPostResult(status: 200);
        },
        partition: () => _partition,
        facts: () => facts,
      );

      // Next boundary after revocation: the drain observes it and denies the
      // newly unauthorized action before any request leaves the device.
      expect(await drain.drain(), 0);
      expect(attempts, 0);
      expect(sent, isEmpty);

      // The intent is not deleted: it is locked in the durable table with its
      // recovery identity (intent id, bound key, payload) intact.
      Future<OutboxOperationRecord> lockedIntent([String id = _intent]) async =>
          (await store.open(
            principalId: _partition.principalId,
            tenantId: _partition.tenantId,
            schoolId: _partition.schoolId,
          ))
              .singleWhere((r) => r.intentId == id);

      final locked = await lockedIntent();
      expect(locked.state, OutboxState.locked);
      expect(locked.intentId, _intent);
      expect(locked.idempotencyKey, boundIdempotencyKey(_op, _intent));
      expect(locked.keyIsBound, isTrue);
      expect(locked.payload, const {'status': 'present'});
      expect(locked.serverCommitted, isFalse);
      expect(locked.recovery, OutboxRecoveryAction.export);

      // Revocation is terminal and wins over late finalization: a later
      // replay pass with valid facts still sends nothing.
      facts = _restored;
      expect(await drain.drain(), 0);
      expect(attempts, 0);

      // Relationship narrowing and a closed provider gate are revocation
      // classes too: both lock, neither is sent.
      for (final narrowing in const [
        (_narrowedIntent, _narrowed),
        (_closedGateIntent, _gateClosed),
      ]) {
        await store.insert(_authored(narrowing.$1));
        facts = narrowing.$2;
        expect(await drain.drain(), 0, reason: narrowing.$1);
        final narrowed = await lockedIntent(narrowing.$1);
        expect(narrowed.state, OutboxState.locked, reason: narrowing.$1);
        expect(narrowed.payload, const {'status': 'present'});
        expect(narrowed.recovery, OutboxRecoveryAction.export);
      }
      expect(attempts, 0);
      expect(sent, isEmpty);

      // Revocation also wins over finalization of a request already in flight:
      // a record found mid-send is fenced indeterminate and then locked, never
      // completed later under the old authority.
      await store.insert(
        _authored(
          _interruptedIntent,
          _partition.schemaProfileVersion,
          OutboxState.sending,
        ),
      );
      facts = _revoked;
      expect(await drain.drain(), 0);
      final interrupted = await lockedIntent(_interruptedIntent);
      expect(interrupted.state, OutboxState.locked);
      expect(interrupted.effectInitiated, isTrue);
      expect(interrupted.attempts, 0);
      expect(attempts, 0);

      // Control: the same drain does send an unimpaired intent, so the zero
      // above is the revocation's effect and not a disabled path.
      await store.insert(_authored(_otherIntent));
      facts = _restored;
      expect(await drain.drain(), 1);
      expect(attempts, 1);
      expect(sent, [boundIdempotencyKey(_op, _otherIntent)]);
      final stillLocked = await lockedIntent();
      expect(stillLocked.state, OutboxState.locked);
      expect(canTransition(OutboxState.locked, OutboxState.sending), isFalse);

      // A revocation answered by the protected boundary itself (forbidden or
      // relationship narrowed) also locks instead of retrying.
      expect(
        classifyTypedResult(
          const TypedPostResult(status: 403, code: 'AUTH.FORBIDDEN'),
        ),
        OutboxState.locked,
      );
      expect(
        classifyTypedResult(
          const TypedPostResult(status: 403, code: 'OPERATION.NOT_PERMITTED'),
        ),
        OutboxState.locked,
      );
    },
  );

  test(
    '$_req FR-015 NOT_PROVEN (row incomplete: durable backend transition across other sessions unproven): a terminal revocation at the protected request boundary '
    'destroys the native credential and the sync fence, keeps the durable '
    'intent, and a verification outage or a bare 401 does not',
    () async {
      final session = await _signedInSession();
      final adapter =
          _RecordingAdapter((_) => _errorBody(401, _signedOutMessage));
      final dio = Dio(BaseOptions(baseUrl: 'https://api.example.test/api/v1'))
        ..httpClientAdapter = adapter;
      dio.interceptors.add(
        AuthInterceptor(
          session.storage,
          dio,
          authority: foregroundAuthority(session.storage, session.sdk),
        ),
      );

      await expectLater(
        dio.get<dynamic>('/students'),
        throwsA(isA<DioException>()),
      );

      // The retry really carried a freshly rotated credential; only the
      // explicit revocation decision on it destroyed local identity.
      expect(session.sdk.issuedRefresh, hasLength(2)); // login + one rotation
      expect(adapter.requests, hasLength(2));
      expect(
        adapter.requests.last.headers['Authorization'],
        startsWith('Bearer '),
      );
      expect(session.storage.rawRead(custodyKey), isNull);
      expect(session.storage.rawRead(syncUserIdKey), isNull);
      expect(session.storage.rawRead(syncTenantIdKey), isNull);

      // A disposable instance afterwards holds no authority at all.
      final endpoint = FakeTokenEndpoint();
      expect(
        await _background(session.storage, endpoint).accessTokenForTransport(),
        isNull,
      );
      expect(endpoint.requests, isEmpty);

      // The local teardown does not delete durable intent authored offline.
      final fx = await _openOutbox();
      addTearDown(fx.db.close);
      await fx.store.insert(_authored());
      final sent = <String>[];
      final drain = TypedOutboxDrain(
        store: fx.store,
        post: (key, body) async {
          sent.add(key);
          return const TypedPostResult(status: 200);
        },
        partition: () => _partition,
        facts: () => _revoked,
      );
      expect(await drain.drain(), 0);
      expect(sent, isEmpty);
      final kept = (await fx.store.open(
        principalId: _partition.principalId,
        tenantId: _partition.tenantId,
        schoolId: _partition.schoolId,
      ))
          .single;
      expect(kept.state, OutboxState.locked);
      expect(kept.intentId, _intent);
      expect(kept.idempotencyKey, boundIdempotencyKey(_op, _intent));

      // Negative controls: an outage 401 and a bare 401 are not revocation
      // evidence, so credential and fence survive (offline work continues).
      for (final body in <ResponseBody Function(RequestOptions)>[
        (_) => _errorBody(401, _verificationOutage),
        (_) => _errorBody(401, ''),
      ]) {
        final other = await _signedInSession();
        final negative = _RecordingAdapter(body);
        final negativeDio =
            Dio(BaseOptions(baseUrl: 'https://api.example.test/api/v1'))
              ..httpClientAdapter = negative;
        negativeDio.interceptors.add(
          AuthInterceptor(
            other.storage,
            negativeDio,
            authority: foregroundAuthority(other.storage, other.sdk),
          ),
        );
        await expectLater(
          negativeDio.get<dynamic>('/students'),
          throwsA(isA<DioException>()),
        );
        expect(negative.requests, hasLength(2));
        expect(other.storage.rawRead(custodyKey), isNotNull);
        expect(other.storage.rawRead(syncUserIdKey), 'teacher-1');
        expect(other.storage.rawRead(syncTenantIdKey), 'tenant-1');
      }
    },
  );

  test(
    '$_req FR-015 NOT_PROVEN (row incomplete: durable backend transition across other sessions unproven): revocation is observed at the durable event poll, and the '
    'feed cannot keep polling on local state once the credential is gone',
    () async {
      final session = await _signedInSession();
      NativeSessionAuthority.installForTesting(
        session.storage,
        foregroundAuthority(session.storage, session.sdk),
      );
      final adapter =
          _RecordingAdapter((_) => _errorBody(401, _signedOutMessage));
      final api = ApiClient(storage: session.storage)
        ..dio.httpClientAdapter = adapter;
      final cursor = _MemoryCursor();
      final feed = DurableEventFeedMultiplexer(
        fetchPage: ({String? after, int limit = 25}) async {
          await api.get<dynamic>('/events');
          throw StateError('the poll must not parse a revoked page');
        },
        cursorStore: cursor,
      );

      await expectLater(feed.pollOnce(), throwsA(isA<DioException>()));

      // Original poll plus exactly one refresh retry, both on the real
      // authenticated transport.
      expect(adapter.requests, hasLength(2));
      expect(
        adapter.requests.every((r) => r.uri.path.endsWith('/events')),
        isTrue,
      );
      expect(
        adapter.requests.last.headers['Authorization'],
        startsWith('Bearer '),
      );
      // The poll retried once with a genuinely rotated credential.
      expect(session.sdk.issuedRefresh, hasLength(2));
      expect(session.storage.rawRead(custodyKey), isNull);
      expect(session.storage.rawRead(syncUserIdKey), isNull);
      expect(session.storage.rawRead(syncTenantIdKey), isNull);
      // Nothing was checkpointed from the revoked page, so a resync replays it.
      expect(await cursor.read(), isNull);

      // The next instance of the same install cannot authenticate a poll.
      final endpoint = FakeTokenEndpoint();
      expect(
        await _background(session.storage, endpoint).accessTokenForTransport(),
        isNull,
      );
      expect(endpoint.requests, isEmpty);
    },
  );

  test(
    '$_req FR-015 NOT_PROVEN (row incomplete: durable backend transition across other sessions unproven): idle/absolute and clock-skew limits deny a positive local '
    'identity cache and a moved or frozen device clock',
    () {
      final t0 = DateTime.utc(2026, 11, 20, 9);
      Map<String, dynamic> lease(DateTime at) => newOfflineIdentityLease(
            roles: const ['TEACHER'],
            tenantId: 'tenant-1',
            tenantTimezone: 'Africa/Nairobi',
            now: at,
          );

      // Inside the absolute window the cache authorizes and charges itself.
      final inside = evaluateOfflineIdentityLease(
        lease(t0),
        t0.add(const Duration(days: 6, hours: 23)),
      );
      expect(inside.isGranted, isTrue);
      expect(inside.reason, 'granted');
      expect(inside.tenantId, 'tenant-1');
      expect(inside.renewal!['consumed_ms'], greaterThan(0));

      // One minute past the absolute limit the cache expires exactly there.
      final past = evaluateOfflineIdentityLease(
        lease(t0),
        t0.add(offlineAuthIdentityMaxAge + const Duration(minutes: 1)),
      );
      expect(past.isGranted, isFalse);
      expect(past.reason, 'exhausted');
      expect(past.renewal, isNull);

      // A device clock slightly behind the save instant is ordinary skew.
      final skewed = evaluateOfflineIdentityLease(
        lease(t0),
        t0.subtract(const Duration(minutes: 4)),
      );
      expect(skewed.isGranted, isTrue);

      // Beyond the skew tolerance the cache is future-dated and refused.
      final future = evaluateOfflineIdentityLease(
        lease(t0),
        t0.subtract(const Duration(minutes: 6)),
      );
      expect(future.isGranted, isFalse);
      expect(future.reason, 'future-dated');

      // A clock set back behind an instant this device already observed is a
      // rollback, and never buys the lease back.
      final observed = evaluateOfflineIdentityLease(
        lease(t0),
        t0.add(const Duration(hours: 1)),
      );
      expect(observed.isGranted, isTrue);
      final rollback = evaluateOfflineIdentityLease(
        observed.renewal!,
        t0.add(const Duration(minutes: 30)),
      );
      expect(rollback.isGranted, isFalse);
      expect(rollback.reason, 'clock-rollback');

      // A frozen clock cannot renew: every offline read charges the lease, so
      // it still dies even though no wall time passes.
      var blob = lease(t0);
      var reads = 0;
      var decision = evaluateOfflineIdentityLease(blob, t0);
      while (decision.isGranted && reads < 2000) {
        blob = decision.renewal!;
        reads++;
        decision = evaluateOfflineIdentityLease(blob, t0);
      }
      expect(reads, 1008);
      expect(decision.isGranted, isFalse);
      expect(decision.reason, 'exhausted');
      expect(
        blob['consumed_ms'],
        offlineAuthIdentityMaxAge.inMilliseconds,
      );
    },
  );

  test(
    '$_req FR-015 NOT_PROVEN (row incomplete: durable backend transition across other sessions unproven): the server-issued pull lease applies its own budget, '
    'revocation and rollback, and malformed custody fails closed',
    () {
      final t0 = DateTime.utc(2026, 11, 20, 9);
      LeaseSummary summary(LeaseState state, {DateTime? expiresAt}) =>
          LeaseSummary(
            leaseId: 'lease-1',
            state: state,
            issuedAt: t0,
            expiresAt: expiresAt,
            token: 'lease-token',
          );

      final custody = LeaseCustody.observed(
        summary(LeaseState.active, expiresAt: t0.add(const Duration(hours: 1))),
        t0,
        t0,
      );
      final admitted = evaluateLease(
        custody,
        t0.add(const Duration(minutes: 50)),
        null,
      );
      expect(admitted.admitted, isTrue);
      expect(admitted.custody.consumedMs, greaterThan(0));

      // Exactly at the configured boundary the lease expires, and the custody
      // is locked so the next evaluation cannot re-open it.
      final expired = evaluateLease(
        custody,
        t0.add(const Duration(hours: 1)),
        null,
      );
      expect(expired.admitted, isFalse);
      expect(expired.reason, 'LEASE_EXPIRED');
      expect(expired.custody.isLocked, isTrue);
      expect(evaluateLease(expired.custody, t0, null).admitted, isFalse);

      // A server revocation, an unavailable lease and a lease with no expiry
      // each deny rather than serve content.
      for (final denied in const [
        LeaseState.revoked,
        LeaseState.unavailable,
        LeaseState.expired,
      ]) {
        final decision = evaluateLease(
          LeaseCustody.observed(
            summary(denied, expiresAt: t0.add(const Duration(hours: 1))),
            t0,
            t0,
          ),
          t0,
          null,
        );
        expect(decision.admitted, isFalse, reason: denied.name);
        expect(decision.custody.isLocked, isTrue, reason: denied.name);
      }
      final noExpiry = evaluateLease(
        LeaseCustody.observed(summary(LeaseState.active), t0, t0),
        t0,
        null,
      );
      expect(noExpiry.admitted, isFalse);
      expect(noExpiry.reason, 'LEASE_UNAVAILABLE');

      // Wall clock behind the last observation is a detected rollback.
      final observedLater = LeaseCustody.observed(
        summary(LeaseState.active, expiresAt: t0.add(const Duration(hours: 1))),
        t0,
        t0.add(const Duration(minutes: 10)),
      );
      final rollback = evaluateLease(
        observedLater,
        t0.add(const Duration(minutes: 2)),
        null,
      );
      expect(rollback.admitted, isFalse);
      expect(rollback.reason, reasonClockRollback);

      // Malformed custody parses as null, which callers treat as locked.
      expect(LeaseCustody.tryParse(const {'lease': 'nope'}), isNull);
      expect(
        LeaseCustody.tryParse(const {
          'lease': {
            'state': 'ACTIVE',
            'issued_at': '2026-11-20T09:00:00Z',
            'expires_at': '2026-11-20T10:00:00Z',
          },
        }),
        isNull,
      );

      // A renewal can never un-revoke custody, and consumption is carried.
      final revoked = custody.renewed(summary(LeaseState.revoked));
      expect(revoked.isLocked, isTrue);
      expect(revoked.consumedMs, custody.consumedMs);
    },
  );

  test(
    '$_req FR-015 NOT_PROVEN (row incomplete: durable backend transition across other sessions unproven): a provider outage, a partial storage failure and a lost '
    'response each leave an explicit unavailable state, one current chain and '
    'no local sign-out',
    () async {
      // Provider outage before any rotation: no token, credential intact.
      final outageStorage = FakeSecureStorage()
        ..seed(custodyKey, jsonEncode({'refresh_token': 'rt-1'}));
      final outage = _ProviderOutage();
      await expectLater(
        _background(outageStorage, outage).refresh(),
        throwsA(isA<SessionRefreshUnavailable>()),
      );
      expect(outage.calls, 1);
      expect(persistedRefreshToken(outageStorage.rawRead(custodyKey)), 'rt-1');
      // The outage is transient, not a revocation: the very next attempt
      // refreshes normally instead of the device signing itself out.
      final recoveredEndpoint = FakeTokenEndpoint();
      expect(
        await _background(outageStorage, recoveredEndpoint).refresh(),
        startsWith('at-background-'),
      );
      expect(recoveredEndpoint.requests, hasLength(1));
      expect(
        persistedRefreshToken(outageStorage.rawRead(custodyKey)),
        'rt-background-1',
      );

      // The provider rotated, the response was lost: one request, no raw
      // replay, an explicit unavailable state and the previous chain intact.
      final lostStorage = FakeSecureStorage()
        ..seed(custodyKey, jsonEncode({'refresh_token': 'rt-1'}));
      final lost = _LostResponse();
      final lostAuthority = _background(lostStorage, lost);
      await expectLater(
        lostAuthority.refresh(),
        throwsA(isA<SessionRefreshUnavailable>()),
      );
      expect(lost.calls, 1);
      expect(persistedRefreshToken(lostStorage.rawRead(custodyKey)), 'rt-1');
      expect(await lostAuthority.accessTokenForTransport(), isNull);

      // A partially failed keychain write: the read-back verification refuses
      // the rotation, so the device never claims a chain it does not hold.
      final droppedStorage = _DroppingWrites()
        ..seed(custodyKey, jsonEncode({'refresh_token': 'rt-1'}));
      final droppedEndpoint = FakeTokenEndpoint();
      await expectLater(
        _background(droppedStorage, droppedEndpoint).refresh(),
        throwsA(isA<SessionRefreshUnavailable>()),
      );
      expect(droppedEndpoint.requests, hasLength(1));
      expect(
        persistedRefreshToken(droppedStorage.rawRead(custodyKey)),
        'rt-1',
      );

      // A write that throws is also an unavailable state, not a sign-out.
      final failingStorage = _FailingWrites()
        ..seed(custodyKey, jsonEncode({'refresh_token': 'rt-1'}));
      await expectLater(
        _background(failingStorage, FakeTokenEndpoint()).refresh(),
        throwsA(isA<SessionRefreshUnavailable>()),
      );
      expect(
        persistedRefreshToken(failingStorage.rawRead(custodyKey)),
        'rt-1',
      );
    },
  );

  test(
    '$_req FR-015 NOT_PROVEN (row incomplete: durable backend transition across other sessions unproven): concurrent rotation of the one adapter entry leaves exactly '
    'one current chain, and the stale engine is refused',
    () async {
      final storage = FakeSecureStorage()
        ..seed(custodyKey, jsonEncode({'refresh_token': 'rt-1'}));

      // A second engine wins the rotation. ADR-012 4.4: every authority
      // refresh now serializes on the native session lock, so the concurrent
      // winner here models an engine outside that lock (the SDK's own
      // auto-refresh until F2(a) is wired); the compare-and-swap backstop
      // must still refuse the stale response.
      final other = _background(
        storage,
        FakeTokenEndpoint(),
        lock: NativeSessionLock(
          mutex: NativeSessionIsolateMutex(name: 'test.fr015.bypass'),
          lockPath: '${Directory.systemTemp.path}/bp_fr015_bypass.lock',
        ),
      );
      final staleAdapter = _RotatingElsewhere(() => other.refresh());
      final stale = _background(storage, staleAdapter);

      await expectLater(
        stale.refresh(),
        throwsA(isA<SessionRefreshUnavailable>()),
      );
      expect(staleAdapter.calls, 1);
      // The winner's chain is the only one persisted; the stale response never
      // overwrote it.
      expect(
        persistedRefreshToken(storage.rawRead(custodyKey)),
        'rt-background-1',
      );
      expect(
        storage.rawRead(custodyKey),
        isNot(contains('rt-stale')),
      );
      expect(await stale.accessTokenForTransport(), isNull);
    },
  );

  test(
    '$_req FR-015 NOT_PROVEN (row incomplete: durable backend transition across other sessions unproven): a stale instance or old profile replays nothing, locks what '
    'it can no longer send and keeps the recovery identity',
    () async {
      final fx = await _openOutbox();
      addTearDown(fx.db.close);
      final store = fx.store;
      await store.insert(_authored());
      await store.insert(_authored(_otherIntent, 'schema-0'));

      final sent = <String>[];
      TypedOutboxDrain drainFor(OfflinePartition partition) => TypedOutboxDrain(
            store: store,
            post: (key, body) async {
              sent.add(key);
              return const TypedPostResult(status: 200);
            },
            partition: () => partition,
            facts: () => _restored,
          );

      // A stale instance signed into another school sees and sends nothing of
      // this partition's queued work.
      final staleInstance = drainFor(
        const OfflinePartition(
          principalId: 'teacher-1',
          tenantId: 'tenant-1',
          schoolId: 'school-2',
          schemaProfileVersion: 'schema-1',
        ),
      );
      expect(await staleInstance.drain(), 0);
      expect(sent, isEmpty);

      // The current partition still refuses the record authored under another
      // profile version: it is locked with its export recovery, not sent.
      expect(await drainFor(_partition).drain(), 1);
      expect(sent, [boundIdempotencyKey(_op, _intent)]);
      final rows = await store.open(
        principalId: _partition.principalId,
        tenantId: _partition.tenantId,
        schoolId: _partition.schoolId,
      );
      final oldProfile = rows.singleWhere((r) => r.intentId == _otherIntent);
      expect(oldProfile.state, OutboxState.locked);
      expect(oldProfile.recovery, OutboxRecoveryAction.export);
      expect(oldProfile.payload, const {'status': 'present'});
      expect(oldProfile.idempotencyKey, boundIdempotencyKey(_op, _otherIntent));
    },
  );
}
