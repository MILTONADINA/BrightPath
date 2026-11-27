// BPB-API-REPLAY FR-011 / US-56.5 — the native 401 re-fetch happens only for a
// safe method or the bound offline sync intent with an unchanged principal,
// tenant and session generation (ADR-012 F5); anything else receives the
// original 401 so the caller reconciles.

import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/api/replay_policy_guard.dart';
import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';

class _RefreshingInterceptor extends AuthInterceptor {
  _RefreshingInterceptor(super.storage, super.dio);

  @override
  Future<String?> refreshAccessToken() async => 'fresh-token';
}

class _OkAdapter implements HttpClientAdapter {
  int fetchCount = 0;
  RequestOptions? last;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    fetchCount++;
    last = options;
    return ResponseBody.fromBytes(
      Uint8List.fromList(utf8.encode(jsonEncode({'ok': true}))),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

class _SpyErrorHandler extends ErrorInterceptorHandler {
  DioException? nextError;
  Response<dynamic>? resolvedResponse;
  final Completer<void> _done = Completer<void>();

  Future<void> get done => _done.future.timeout(const Duration(seconds: 10));

  @override
  void next(DioException error) {
    nextError = error;
    if (!_done.isCompleted) _done.complete();
  }

  @override
  void resolve(Response<dynamic> response) {
    resolvedResponse = response;
    if (!_done.isCompleted) _done.complete();
  }

  @override
  void reject(
    DioException error, [
    bool callFollowingErrorInterceptor = false,
  ]) {
    nextError = error;
    if (!_done.isCompleted) _done.complete();
  }
}

DioException _unauthorized(RequestOptions options) => DioException(
  requestOptions: options,
  response: Response<dynamic>(requestOptions: options, statusCode: 401),
  type: DioExceptionType.badResponse,
);

SyncReplayBinding _sync({
  String key = 'op-1',
  String? principal = 'teacher-1',
  String? tenant = 'tenant-1',
  String? generation = 'gen-A',
}) => SyncReplayBinding(
  operationId: 'op-1',
  idempotencyKey: key,
  principal: principal,
  tenant: tenant,
  sessionGeneration: generation,
);

/// The custody entry carrying session [generation] (ADR-012 F5).
String _entryUnder(String generation) => withSessionGeneration(
  jsonEncode({'refresh_token': 'r-1', 'access_token': ''}),
  generation,
);

void main() {
  group('FR-011 decideClientReplay', () {
    test('safe methods may be re-fetched without any policy', () {
      for (final m in ['GET', 'head', 'OPTIONS']) {
        expect(
          decideClientReplay(trigger: ClientReplayTrigger.http401, method: m),
          ReplayVerdict.replay,
        );
      }
    });

    test(
      'an effectful method with no policy and no sync binding fails closed',
      () {
        for (final m in ['POST', 'PUT', 'PATCH', 'DELETE']) {
          expect(
            decideClientReplay(trigger: ClientReplayTrigger.http401, method: m),
            ReplayVerdict.reconcileBeforeRetry,
          );
        }
      },
    );

    test('the bound sync intent replays only with unchanged owner and key', () {
      ReplayVerdict v(
        SyncReplayBinding current, [
        ClientReplayTrigger t = ClientReplayTrigger.http401,
      ]) => decideClientReplay(
        trigger: t,
        method: 'POST',
        syncOriginal: _sync(),
        syncCurrent: current,
      );
      expect(v(_sync()), ReplayVerdict.replay);
      expect(
        v(_sync(principal: 'teacher-2')),
        ReplayVerdict.reconcileBeforeRetry,
      );
      expect(v(_sync(tenant: 'tenant-2')), ReplayVerdict.reconcileBeforeRetry);
      expect(v(_sync(principal: null)), ReplayVerdict.reconcileBeforeRetry);
      expect(v(_sync(key: 'other-key')), ReplayVerdict.reconcileBeforeRetry);
      expect(
        v(_sync(generation: 'gen-B')),
        ReplayVerdict.reconcileBeforeRetry,
      );
      expect(v(_sync(generation: null)), ReplayVerdict.reconcileBeforeRetry);
      expect(v(_sync(generation: '')), ReplayVerdict.reconcileBeforeRetry);
      expect(
        v(_sync(), ClientReplayTrigger.timeout),
        ReplayVerdict.reconcileBeforeRetry,
      );
    });

    test(
      'a generated policy replays only for its trigger and a full binding',
      () {
        const bound = ReplayBinding(
          principal: 'p',
          scope: 't/s',
          bodyDigest: 'd',
          operation: 'TEST.CREATE',
          intentId: 'i',
          idempotencyKey: 'k',
          sessionGeneration: '7',
        );
        expect(
          decideClientReplay(
            trigger: ClientReplayTrigger.http401,
            method: 'POST',
            policy: ClientReplayPolicy.afterRefresh,
            original: bound,
            current: bound,
          ),
          ReplayVerdict.replay,
        );
        for (final p in ClientReplayPolicy.values.where(
          (p) => p != ClientReplayPolicy.afterRefresh,
        )) {
          expect(
            decideClientReplay(
              trigger: ClientReplayTrigger.http401,
              method: 'POST',
              policy: p,
              original: bound,
              current: bound,
            ),
            ReplayVerdict.reconcileBeforeRetry,
          );
        }
        expect(
          decideClientReplay(
            trigger: ClientReplayTrigger.http401,
            method: 'POST',
            policy: ClientReplayPolicy.afterRefresh,
            original: bound,
            current: const ReplayBinding(principal: 'p'),
          ),
          ReplayVerdict.reconcileBeforeRetry,
        );
      },
    );
  });

  group('US-56.5 AuthInterceptor 401 re-fetch', () {
    Future<(_SpyErrorHandler, _OkAdapter)> run(
      RequestOptions options,
      FakeSecureStorage storage,
    ) async {
      final adapter = _OkAdapter();
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test'))
        ..httpClientAdapter = adapter;
      final handler = _SpyErrorHandler();
      _RefreshingInterceptor(
        storage,
        dio,
      ).onError(_unauthorized(options), handler);
      await handler.done;
      return (handler, adapter);
    }

    test(
      'an effectful request outside the sync scope gets the original 401',
      () async {
        final options = RequestOptions(path: '/messages', method: 'POST');
        final (handler, adapter) = await run(options, FakeSecureStorage());
        expect(adapter.fetchCount, 0, reason: 'never resend blindly');
        expect(handler.nextError?.response?.statusCode, 401);
        expect(handler.resolvedResponse, isNull);
      },
    );

    test('a GET is still re-fetched with the refreshed token', () async {
      final options = RequestOptions(path: '/students');
      final (handler, adapter) = await run(options, FakeSecureStorage());
      expect(adapter.fetchCount, 1);
      expect(adapter.last?.headers['Authorization'], 'Bearer fresh-token');
      expect(handler.resolvedResponse?.statusCode, 200);
    });

    test(
      'the bound sync intent with an unchanged owner is re-fetched',
      () async {
        final storage = FakeSecureStorage()
          ..seed(nativeSessionPersistKey(), _entryUnder('gen-A'))
          ..seed(syncUserIdKey, 'teacher-1')
          ..seed(syncTenantIdKey, 'tenant-1');
        final options = RequestOptions(path: '/sync/record/x', method: 'POST')
          ..headers['Idempotency-Key'] = 'op-1'
          ..extra[syncReplayBindingExtraKey] = _sync();
        final (handler, adapter) = await run(options, storage);
        expect(adapter.fetchCount, 1);
        expect(adapter.last?.headers['Idempotency-Key'], 'op-1');
        expect(handler.resolvedResponse?.statusCode, 200);
      },
    );

    test(
      'a sync intent whose signed-in owner changed is not re-fetched',
      () async {
        final storage = FakeSecureStorage()
          ..seed(nativeSessionPersistKey(), _entryUnder('gen-A'))
          ..seed(syncUserIdKey, 'teacher-2')
          ..seed(syncTenantIdKey, 'tenant-1');
        final options = RequestOptions(path: '/sync/record/x', method: 'POST')
          ..headers['Idempotency-Key'] = 'op-1'
          ..extra[syncReplayBindingExtraKey] = _sync();
        final (handler, adapter) = await run(options, storage);
        expect(adapter.fetchCount, 0);
        expect(handler.nextError?.response?.statusCode, 401);
      },
    );

    for (final (label, entry) in [
      ('a new generation (same-principal re-login)', _entryUnder('gen-B')),
      ('no generation in the custody entry', jsonEncode({'refresh_token': 'r'})),
      ('no custody entry at all', null),
    ]) {
      test('ADR-012 F5: a sync intent is not re-fetched under $label', () async {
        final storage = FakeSecureStorage()
          ..seed(syncUserIdKey, 'teacher-1')
          ..seed(syncTenantIdKey, 'tenant-1');
        if (entry != null) storage.seed(nativeSessionPersistKey(), entry);
        final options = RequestOptions(path: '/sync/record/x', method: 'POST')
          ..headers['Idempotency-Key'] = 'op-1'
          ..extra[syncReplayBindingExtraKey] = _sync();
        final (handler, adapter) = await run(options, storage);
        expect(adapter.fetchCount, 0, reason: 'never resend across sessions');
        expect(handler.nextError?.response?.statusCode, 401);
      });
    }
  });
}
