// Shared real-path harness for the ADR-012 offline/sync falsifiers (F5, F6,
// F7, F11, F12, F15). Not a test file itself.
//
// Only three things are fake, as ADR-012 requires: the HTTP boundary (one
// adapter for the provider refresh endpoint, one for the NestJS backend), the
// platform secure-storage channel and the clock. Everything between them is
// production code: NativeSessionRefresh, NativeSessionAuthority,
// AuthInterceptor, DioIntentTransport, IntentDispatcher, IntentAuthor and the
// Drift IntentStore on NativeDatabase.memory().

import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/intent/intent_author.dart';
import 'package:brightpath/core/offline/intent/intent_capture_lease.dart';
import 'package:brightpath/core/offline/intent/intent_dispatcher.dart';
import 'package:brightpath/core/offline/intent/intent_generation_fence.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:brightpath/core/offline/intent/intent_transport.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart' show addTearDown;
import 'package:supabase_flutter/supabase_flutter.dart' show Session, User;

import '../../../helpers/fake_secure_storage.dart';
import '../intent/intent_test_support.dart';

const apiBase = 'https://api.example.test';

/// Fake HTTP boundary. [respond] may be swapped mid-test (e.g. reconnect).
class ScriptedAdapter implements HttpClientAdapter {
  ScriptedAdapter(this.respond);
  Future<ResponseBody> Function(RequestOptions) respond;
  final List<RequestOptions> requests = [];

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    requests.add(options);
    return respond(options);
  }

  Iterable<RequestOptions> to(String path) =>
      requests.where((r) => r.uri.path == path);
}

ResponseBody jsonBody(int status, Object body) => ResponseBody.fromString(
      jsonEncode(body),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );

/// The refresh-only adapter value the authority keeps at rest.
String adapterValue(String refresh) => jsonEncode({
      'access_token': refreshOnlyAccessPlaceholder,
      'refresh_token': refresh,
      'expires_at': 0,
    });

/// Provider refresh replies.
Future<ResponseBody> providerOutage(RequestOptions _) async =>
    jsonBody(503, {'code': 'unexpected_failure'});

Future<ResponseBody> providerRotates(RequestOptions _) async => jsonBody(200, {
      'access_token': 'access-2',
      'refresh_token': 'rotated-refresh',
      'token_type': 'bearer',
      'expires_in': 3600,
      'expires_at': 4102444800,
      'user': {'id': 'teacher-a'},
    });

/// Backend replies for `POST /sync/intents/batch`.
Future<ResponseBody> Function(RequestOptions) batchReplying(
  String status, [
  String? code,
]) =>
    (options) async {
      final items = (options.data as Map)['items'] as List;
      return jsonBody(200, [
        for (final item in items)
          {
            'intent_id': (item as Map)['intent_id'],
            'status': status,
            if (code != null) 'code': code,
          },
      ]);
    };

Future<ResponseBody> backendUnauthorized(RequestOptions _) async =>
    jsonBody(401, {'code': 'AUTH.TOKEN.EXPIRED'});

Future<ResponseBody> backendUnreachable(RequestOptions options) async =>
    throw DioException.connectionError(
      requestOptions: options,
      reason: 'no network',
    );

Session session(String owner, String token) => Session(
      accessToken: token,
      tokenType: 'bearer',
      user: User(
        id: owner,
        appMetadata: const {},
        userMetadata: const {},
        aud: 'authenticated',
        createdAt: '2026-01-01T00:00:00Z',
      ),
    );

/// The default custody, seeded under session [generation].
FakeSecureStorage storageUnder(String generation) => FakeSecureStorage()
  ..seed(
    nativeSessionPersistKey(),
    withSessionGeneration(adapterValue('old-refresh'), generation),
  )
  ..seed(syncUserIdKey, 'teacher-a')
  ..seed(syncTenantIdKey, 'tenant-1')
  ..seed(syncOrganizationIdKey, 'school-1');

class CustodyStack {
  final FakeSecureStorage storage;
  final ScriptedAdapter provider;
  final ScriptedAdapter backend;
  final NativeSessionAuthority authority;
  final Dio dio;
  final AppDatabase db;
  final IntentStore store;
  final IntentAuthor author;
  final IntentDispatcher dispatcher;
  final IntentTransport transport;
  IntentPartition? active;
  int now = DateTime.utc(2026, 11, 20, 8).millisecondsSinceEpoch;

  /// The custody entry as seeded, for [custodyIntact].
  String? seededEntry;

  CustodyStack._(
    this.storage,
    this.provider,
    this.backend,
    this.authority,
    this.dio,
    this.db,
    this.store,
    this.author,
    this.dispatcher,
    this.transport,
    this.active,
  );

  factory CustodyStack({
    Future<ResponseBody> Function(RequestOptions)? backend,
    Future<ResponseBody> Function(RequestOptions)? provider,
    FakeSecureStorage? storage,
    AppDatabase? db,
    bool coldStart = false,
    IntentCaptureLease? captureLease,
    IntentGenerationRebind rebind = IntentGenerationRebind.denied,
  }) {
    final secure = storage ??
        (FakeSecureStorage()
          ..seed(nativeSessionPersistKey(), adapterValue('old-refresh'))
          ..seed(syncUserIdKey, 'teacher-a')
          ..seed(syncTenantIdKey, 'tenant-1')
          ..seed(syncOrganizationIdKey, 'school-1'));
    final providerHttp = ScriptedAdapter(provider ?? providerOutage);
    final backendHttp = ScriptedAdapter(backend ?? batchReplying('COMMITTED'));
    final authority = NativeSessionAuthority(
      secure,
      refresher: NativeSessionRefresh(
        secure,
        authClient: () => null,
        transport: Dio()..httpClientAdapter = providerHttp,
      ),
      activation: NativeCustodyActivation.enabledForTesting,
      authClient: () => null,
    );
    // A cold start holds no access token in memory.
    if (!coldStart) authority.adoptSession(session('teacher-a', 'access-1'));
    final dio = Dio(BaseOptions(baseUrl: apiBase))
      ..httpClientAdapter = backendHttp;
    dio.interceptors.add(AuthInterceptor(secure, dio, authority: authority));
    final database = db ?? memoryDb();
    if (db == null) addTearDown(database.close);
    late final CustodyStack stack;
    final store = IntentStore(database, FakeSealer(), clock: () => stack.now);
    final transport = DioIntentTransport(
      dio,
      clock: () => DateTime.fromMillisecondsSinceEpoch(stack.now),
    );
    final dispatcher = IntentDispatcher(
      store: store,
      transport: transport,
      gate: gateAll,
      partition: () => stack.active,
      clock: () => stack.now,
      generation: () => persistedSessionGeneration(secure),
      rebind: rebind,
    );
    stack = CustodyStack._(
      secure,
      providerHttp,
      backendHttp,
      authority,
      dio,
      database,
      store,
      IntentAuthor(
        store: store,
        gate: gateAll,
        captureGeneration: () => persistedSessionGeneration(secure),
        captureLease: captureLease,
      ),
      dispatcher,
      transport,
      partitionA,
    )..seededEntry = secure.rawRead(nativeSessionPersistKey());
    return stack;
  }

  /// A second real dispatcher over the same store and transport whose
  /// session partition comes from [resolve].
  IntentDispatcher dispatcherWith(IntentPartitionResolver resolve) =>
      IntentDispatcher(
        store: store,
        transport: transport,
        gate: gateAll,
        partition: resolve,
        clock: () => now,
        generation: () => persistedSessionGeneration(storage),
      );

  Future<OperationIntent> capture({
    String recordId = recordA,
    String status = 'present',
  }) =>
      author.author(
        partition: partitionA,
        operationId: 'attendance_records.upsert',
        recordId: recordId,
        payload: attendancePayload(status: status),
      );

  Future<List<OperationIntent>> intents([IntentPartition? partition]) async =>
      (await store.load(partition ?? partitionA)).intents;

  int get batchSends => backend.to('/sync/intents/batch').length;

  /// A sign-in of [owner]: a new custody entry under [generation].
  Future<void> reLogin(String generation, {String owner = 'teacher-a'}) async {
    await storage.write(
      key: nativeSessionPersistKey(),
      value: withSessionGeneration(adapterValue('new-refresh'), generation),
    );
    authority.adoptSession(session(owner, 'access-2'));
  }

  /// The credential entry and sync fence are exactly as seeded.
  bool get custodyIntact =>
      storage.rawRead(nativeSessionPersistKey()) == seededEntry &&
      storage.rawRead(syncUserIdKey) == 'teacher-a' &&
      storage.rawRead(syncTenantIdKey) == 'tenant-1';
}
