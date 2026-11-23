// Feature 42 FR-015 (BP-SESSION-REVOKE-001), native side.
//
// The row text (features/feature-42-web-native-credentials.md FR-015) asks for
// a DURABLE BACKEND transition: revocation of one or all selected sessions and
// device registrations, observed at the next protected boundary, event poll,
// push registration and offline replay on every disposable instance; terminal
// and winning over late finalization; exact idle/absolute/access boundaries;
// and faults during revocation leaving one current chain or an explicit
// terminal/unavailable state.
//
// What the DEVICE owns and is proved here
// --------------------------------------
// * The protected request boundary: the real ApiClient + AuthInterceptor
//   transport, so a terminal revocation answer destroys the local credential
//   and the sync fence at that boundary (lib/core/api/auth_interceptor.dart,
//   lib/core/api/auth_session_clear.dart, lib/core/auth/sync_session_fence.dart).
// * The offline replay boundary: the durable Drift typed outbox, where a
//   revoked entitlement/profile/provider gate LOCKS the queued intent instead
//   of sending it, and the recovery identity (intent id, bound idempotency
//   key, payload) survives (lib/offline/typed_outbox_drain.dart,
//   lib/offline/revoked_entitlement_replay.dart,
//   lib/offline/typed_outbox_store.dart).
// * The disposable-instance rule: a second instance of the same install holds
//   no authority after the revocation, because the credential is gone from the
//   one platform adapter entry.
//
// What is NOT proved here (and is named in the sibling NOT_PROVEN title)
// ---------------------------------------------------------------------
// The durable backend transition itself: revoking one or all sessions in the
// server's session store, the FCM push-registration revocation, the
// server-issued session fixation and stolen-handle authority, the configured
// idle/absolute/access policy with its server-side skew, and the ambiguous
// provider-logout reconciliation are backend-owned and need the two-instance
// PostgreSQL harness. ADR-012 (native session custody) is still PROPOSED, so
// the at-rest representation and the fencing generation it defines are not an
// accepted decision this device may claim.
import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_lock.dart';
import 'package:brightpath/core/auth/secure_supabase_local_storage.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/typed_operation_record.dart';
import 'package:brightpath/features/offline_outbox/outbox_store_setup.dart';
import 'package:brightpath/offline/offline_envelope_contract.dart'
    show OfflinePartition;
import 'package:brightpath/offline/revoked_entitlement_replay.dart'
    show ReplayFacts;
import 'package:brightpath/offline/typed_outbox_drain.dart';
import 'package:brightpath/offline/typed_outbox_sender.dart'
    show TypedPostResult;
import 'package:brightpath/offline/typed_outbox_store.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/auth/native_custody_test_support.dart'
    show custodyKey, FakeProviderSdk, FakeTokenEndpoint, foregroundAuthority;
import '../helpers/fake_secure_storage.dart';

const _req = 'BP-SESSION-REVOKE-001';
const _op = 'attendance.capture.commit';
const _intent = '4c1d7a52-90ce-4b1f-8f33-6d2a1e0b7c11';
const _otherIntent = '9f0b3c6d-2e41-4f5a-b7c8-1d2e3f405162';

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

/// Entitlement revoked after the intent was queued.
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

class _Session {
  _Session(this.storage, this.sdk);

  final FakeSecureStorage storage;
  final FakeProviderSdk sdk;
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

Future<AppDatabase> _openOutbox() async {
  final db = AppDatabase(NativeDatabase.memory());
  await ensureOperationOutboxTable(db);
  addTearDown(db.close);
  return db;
}

void main() {
  test(
    '$_req FR-015 NOT_PROVEN (the durable backend transition across other '
    'sessions, the event poll and the push registration are unproven, and '
    'the native session fencing generation depends on the not-yet-accepted '
    'ADR-012 decision): a terminal revocation at the protected request '
    'boundary destroys the native credential and the sync fence, a disposable '
    'instance holds no authority, the durable offline replay locks the '
    'revoked intent without sending it, and a verification outage or a bare '
    '401 destroys nothing',
    () async {
      // ---- the protected request boundary ----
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

      // A disposable instance afterwards holds no authority at all: it never
      // reaches the provider, because the refresh credential is gone.
      final endpoint = FakeTokenEndpoint();
      expect(
        await _background(session.storage, endpoint).accessTokenForTransport(),
        isNull,
      );
      expect(endpoint.requests, isEmpty);

      // ---- the offline replay boundary ----
      // The durable intent authored before the revocation is kept, locked and
      // never sent: its recovery identity survives so the user can export or
      // re-enter it.
      final db = await _openOutbox();
      final store = DriftTypedOutboxStore(db);
      await store.insert(_authored());

      final sent = <String>[];
      final drain = TypedOutboxDrain(
        store: store,
        post: (key, body) async {
          sent.add(key);
          return const TypedPostResult(status: 200);
        },
        partition: () => _partition,
        facts: () => _revoked,
      );
      expect(await drain.drain(), 0);
      expect(sent, isEmpty);

      final locked = (await store.open(
        principalId: _partition.principalId,
        tenantId: _partition.tenantId,
        schoolId: _partition.schoolId,
      ))
          .single;
      expect(locked.state, OutboxState.locked);
      expect(locked.intentId, _intent);
      expect(locked.idempotencyKey, boundIdempotencyKey(_op, _intent));
      expect(locked.keyIsBound, isTrue);
      expect(locked.payload, const {'status': 'present'});
      expect(locked.serverCommitted, isFalse);
      expect(locked.recovery, OutboxRecoveryAction.export);

      // Revocation is terminal and wins over late finalization: a later pass
      // with valid facts still sends nothing.
      final lateDrain = TypedOutboxDrain(
        store: store,
        post: (key, body) async {
          sent.add(key);
          return const TypedPostResult(status: 200);
        },
        partition: () => _partition,
        facts: () => _restored,
      );
      expect(await lateDrain.drain(), 0);
      expect(sent, isEmpty);

      // Control: an unimpaired intent IS sent, so the zero above is the
      // revocation's effect and not a disabled path.
      await store.insert(_authored(_otherIntent));
      final controlDrain = TypedOutboxDrain(
        store: store,
        post: (key, body) async {
          sent.add(key);
          return const TypedPostResult(status: 200);
        },
        partition: () => _partition,
        facts: () => _restored,
      );
      expect(await controlDrain.drain(), 1);
      expect(sent, [boundIdempotencyKey(_op, _otherIntent)]);

      // ---- negative controls: an outage is not a revocation ----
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
}
