// Feature 42 FR-015 (BP-SESSION-REVOKE-001): native observation of revocation.
//
// Revocation itself is a durable BACKEND transition. This file proves the part
// that lives in apps/flutter/lib: once the device observes the terminal
// decision at one protected boundary, every later native boundary — another
// protected call, the durable event poll, device-token (push) registration and
// the durable offline replay — presents no credential for that session and has
// no effect, on this instance and on a disposable instance of the same
// install. Revocation is terminal: restoring the entitlement facts later does
// not release the queued intent.
//
// Network and the provider token endpoint are the only fakes. Every path under
// test is real app code: ApiClient + AuthInterceptor, the native session
// authority, DurableEventFeedMultiplexer, the device-token registration that
// PushNotificationService uses, and the Drift typed outbox.
import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/secure_supabase_local_storage.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/database/app_database.dart'
    hide SyncOperation;
import 'package:brightpath/core/notifications/device_token_registration.dart';
import 'package:brightpath/core/offline/typed_operation_record.dart';
import 'package:brightpath/core/realtime/durable_event_feed.dart';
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
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/auth/native_custody_test_support.dart'
    show
        FakeProviderSdk,
        FakeTokenEndpoint,
        backgroundAuthority,
        custodyKey,
        foregroundAuthority;
import '../helpers/fake_secure_storage.dart';

const _op = 'attendance.capture.commit';
const _intent = '4c1d7a52-90ce-4b1f-8f33-6d2a1e0b7c11';
const _otherIntent = '9f0b3c6d-2e41-4f5a-b7c8-1d2e3f405162';

const _partition = OfflinePartition(
  principalId: 'teacher-1',
  tenantId: 'tenant-1',
  schoolId: 'school-1',
  schemaProfileVersion: 'schema-1',
);

/// The backend's explicit terminal decision, as the device sees it on a
/// protected boundary after a successful refresh.
const _signedOutMessage =
    'This session has been signed out. Please sign in again.';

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

OutboxOperationRecord _authored([String intentId = _intent]) =>
    OutboxOperationRecord(
      intentId: intentId,
      catalogueOperationId: _op,
      idempotencyKey: boundIdempotencyKey(_op, intentId),
      principalId: _partition.principalId,
      tenantId: _partition.tenantId,
      schoolId: _partition.schoolId,
      schemaProfileVersion: _partition.schemaProfileVersion,
      authoredAt: DateTime.utc(2026, 11, 20, 9),
      payload: const {'status': 'present'},
      state: OutboxState.pending,
    );

ResponseBody _json(int status, Map<String, Object?> body) =>
    ResponseBody.fromString(
      jsonEncode(body),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );

/// Fake HTTP only: records every request the real transport made, and answers
/// as the backend does before/after the revocation decision.
class _RecordingBackend implements HttpClientAdapter {
  final List<RequestOptions> requests = [];
  bool revoked = false;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    if (revoked) {
      return _json(401, {
        'success': false,
        'error': {'code': 'UNAUTHORIZED', 'message': _signedOutMessage},
      });
    }
    return _json(200, {'success': true});
  }
}

class _MemoryCursor implements EventCursorStore {
  String? _cursor;

  @override
  Future<String?> read() async => _cursor;

  @override
  Future<void> write(String cursor) async => _cursor = cursor;
}

class _Install {
  _Install(this.storage, this.sdk);

  final FakeSecureStorage storage;
  final FakeProviderSdk sdk;
}

/// A signed-in native install: the provider SDK owns the one adapter entry, so
/// the revocation clears a credential that really exists.
Future<_Install> _signedInInstall() async {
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
  NativeSessionAuthority.installForTesting(
    storage,
    foregroundAuthority(storage, sdk),
  );
  return _Install(storage, sdk);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() => SharedPreferences.setMockInitialValues({}));

  test(
    'Feature 42 FR-015 (BP-SESSION-REVOKE-001) NOT_PROVEN (the durable '
    'backend transition, boundary skew and fault handling are server-owned '
    'and unproven here): a revocation observed on the '
    'native client ends the session at the next protected call, event poll, '
    'device-token registration and offline replay, and nothing is replayed '
    'for the revoked session',
    () async {
      final install = await _signedInInstall();
      final backend = _RecordingBackend();
      final api = ApiClient(storage: install.storage)
        ..dio.httpClientAdapter = backend;

      // Control: while the session is current, the push registration is a real
      // protected call and really carries the issued bearer.
      await registerDeviceToken(
        api,
        token: 'fcm-token-a',
        platform: 'android',
      );
      expect(backend.requests, hasLength(1));
      expect(backend.requests.single.path, '/notifications/device-token');
      expect(
        backend.requests.single.headers['Authorization'],
        startsWith('Bearer '),
      );
      expect(backend.requests.single.data, {
        'token': 'fcm-token-a',
        'platform': 'android',
      });

      // Control: the same transport serves an ordinary protected read.
      await api.get<dynamic>('/students');
      expect(backend.requests, hasLength(2));
      expect(
        backend.requests.last.headers['Authorization'],
        startsWith('Bearer '),
      );

      // The next protected boundary after revocation: one rotation, then the
      // explicit terminal decision on the retry. The device ends the session.
      backend.revoked = true;
      await expectLater(
        api.get<dynamic>('/students'),
        throwsA(isA<DioException>()),
      );
      expect(backend.requests, hasLength(4)); // 2 earlier + original + retry
      expect(
        backend.requests.last.headers['Authorization'],
        startsWith('Bearer '),
      );
      expect(install.sdk.issuedRefresh, hasLength(2)); // login + one rotation
      expect(install.storage.rawRead(custodyKey), isNull);
      expect(install.storage.rawRead(syncUserIdKey), isNull);
      expect(install.storage.rawRead(syncTenantIdKey), isNull);

      // A disposable instance of the same install (a background engine with no
      // SDK memory) has nothing left to present.
      final requestsAtRevocation = backend.requests.length;
      final endpoint = FakeTokenEndpoint();
      NativeSessionAuthority.installForTesting(
        install.storage,
        backgroundAuthority(install.storage, endpoint),
      );
      final disposable = ApiClient(storage: install.storage)
        ..dio.httpClientAdapter = backend;

      // Push registration boundary: the registration is denied, presents no
      // bearer, and does not even attempt a rotation.
      await expectLater(
        registerDeviceToken(
          disposable,
          token: 'fcm-token-a',
          platform: 'android',
        ),
        throwsA(
          isA<DioException>().having(
            (error) => error.response?.statusCode,
            'status',
            401,
          ),
        ),
      );
      expect(backend.requests, hasLength(requestsAtRevocation + 1));
      expect(backend.requests.last.path, '/notifications/device-token');
      expect(backend.requests.last.headers.containsKey('Authorization'), isFalse);
      expect(endpoint.requests, isEmpty);

      // Event poll boundary: the revoked page is never parsed or checkpointed,
      // and no credential is issued for the poll.
      final cursor = _MemoryCursor();
      final feed = DurableEventFeedMultiplexer(
        fetchPage: ({String? after, int limit = 25}) async {
          await disposable.get<dynamic>('/events');
          throw StateError('a revoked event page must never be parsed');
        },
        cursorStore: cursor,
      );
      await expectLater(feed.pollOnce(), throwsA(isA<DioException>()));
      expect(backend.requests, hasLength(requestsAtRevocation + 2));
      expect(backend.requests.last.path, '/events');
      expect(backend.requests.last.headers.containsKey('Authorization'), isFalse);
      expect(await cursor.read(), isNull);
      expect(endpoint.requests, isEmpty);

      // A later retry of the same poll still presents nothing: no replay for
      // the revoked session and no silent re-authentication.
      await expectLater(feed.pollOnce(), throwsA(isA<DioException>()));
      expect(backend.requests, hasLength(requestsAtRevocation + 3));
      expect(backend.requests.last.headers.containsKey('Authorization'), isFalse);
      expect(endpoint.requests, isEmpty);
      expect(install.storage.rawRead(custodyKey), isNull);

      // Every request after the revocation boundary really left the device and
      // none of them presented a credential: the session was not silently
      // re-established by any later native boundary.
      final afterRevocation = backend.requests.skip(requestsAtRevocation);
      expect(afterRevocation, hasLength(3));
      expect(
        afterRevocation.every((r) => !r.headers.containsKey('Authorization')),
        isTrue,
      );

      // Offline replay boundary: the intent authored under the current session
      // is locked, unsent, and keeps its recovery identity.
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      await ensureOperationOutboxTable(db);
      final store = DriftTypedOutboxStore(db);
      await store.insert(_authored());

      final sent = <String>[];
      var facts = _revoked;
      final drain = TypedOutboxDrain(
        store: store,
        post: (key, body) async {
          sent.add(key);
          return const TypedPostResult(status: 200);
        },
        partition: () => _partition,
        facts: () => facts,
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

      // Revocation is terminal and wins over late finalization: the intent is
      // still not sent after the entitlement facts read as valid again.
      facts = _restored;
      expect(await drain.drain(), 0);
      expect(sent, isEmpty);

      // Control: an unimpaired intent is still sent, so the zero above is the
      // revocation's effect and not a disabled drain.
      await store.insert(_authored(_otherIntent));
      expect(await drain.drain(), 1);
      expect(sent, [boundIdempotencyKey(_op, _otherIntent)]);
    },
  );
}
