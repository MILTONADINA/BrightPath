// Shared harness for the T2 boot-custody tests (F-2, F-4, F-5). Not a test
// file itself: it boots the PRODUCTION `AuthNotifier._init` against an
// installed native-session authority, a fake platform keystore and the real
// router decision, so each finding is proved on the production boot path.
import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_logout_port.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/native_unbound_session.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import 'fake_secure_storage.dart';

const t2CustodyKey = 'sb-testref-auth-token';
const t2UserId = 'user-26';

class T2EmptyAsyncStorage extends GotrueAsyncStorage {
  const T2EmptyAsyncStorage();

  @override
  Future<String?> getItem({required String key}) async => null;

  @override
  Future<void> removeItem({required String key}) async {}

  @override
  Future<void> setItem({required String key, required String value}) async {}
}

/// Supabase must exist for the notifier's SDK-session and event seams; no
/// network is reachable and no provider session can be restored from it.
Future<void> initSupabaseForBootTests() => Supabase.initialize(
      url: 'http://127.0.0.1:1',
      publishableKey: 'test-publishable-key',
      authOptions: const FlutterAuthClientOptions(
        localStorage: EmptyLocalStorage(),
        pkceAsyncStorage: T2EmptyAsyncStorage(),
      ),
      debug: false,
    );

/// A provider token endpoint that cannot be reached (classroom, no signal).
class UnreachableEndpoint implements HttpClientAdapter {
  int requests = 0;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests++;
    throw DioException.connectionError(
      requestOptions: options,
      reason: 'No signal',
    );
  }
}

class OfflineApi extends ApiClient {
  OfflineApi() : super(storage: FakeSecureStorage());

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

/// Counts (and, per test, fakes) every refresh the notifier asks for.
class CountingRefresh extends NativeSessionRefresh {
  CountingRefresh(super.storage)
      : super(
          persistSessionKey: t2CustodyKey,
          authClient: () => null,
        );

  int calls = 0;

  @override
  Future<String?> refresh() async {
    calls++;
    return null;
  }
}

NativeSessionRefresh unreachableRefresh(FlutterSecureStorage storage) =>
    NativeSessionRefresh(
      storage,
      persistSessionKey: t2CustodyKey,
      authClient: () => null,
      transport: Dio()..httpClientAdapter = UnreachableEndpoint(),
    );

NativeSessionAuthority t2Authority(
  FlutterSecureStorage storage, {
  required NativeCustodyActivation activation,
  NativeSessionRefresh? refresher,
}) {
  final authority = NativeSessionAuthority(
    storage,
    persistSessionKey: t2CustodyKey,
    activation: activation,
    authClient: () => null,
    refresher: refresher,
  );
  NativeSessionAuthority.installForTesting(storage, authority);
  return authority;
}

/// The generation [refreshOnlyEntry] carries, as a real ceremony stamps one.
const t2Generation = 'gen-t2';

/// The bind record a successful bind leaves beside the entry (draft A2): a
/// cold start keeps only a credential whose generation has one.
void seedBindRecord(FakeSecureStorage storage) => storage.seed(
      revocationCapabilityKey('t2-provider-session'),
      bindRecordValue(
        sessionId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
        capability: 't2-capability',
        generation: t2Generation,
      ),
    );

/// The at-rest representation a real sign-in leaves: refresh-only, no reusable
/// access token (ADR-012 3), stamped with [t2Generation].
String refreshOnlyEntry(String refreshToken) => withSessionGeneration(
      _refreshOnly(refreshToken),
      t2Generation,
    );

String _refreshOnly(String refreshToken) => toRefreshOnlyRepresentation(
      jsonEncode(
        Session(
          accessToken: 'at-spent-REUSABLE',
          refreshToken: refreshToken,
          tokenType: 'bearer',
          user: const User(
            id: t2UserId,
            appMetadata: {},
            userMetadata: {},
            aud: 'authenticated',
            createdAt: '2026-01-01T00:00:00Z',
          ),
        ).toJson(),
      ),
    );

class T2BootAuth extends AuthNotifier {
  T2BootAuth(this.storage);

  final FlutterSecureStorage storage;
  final ready = Completer<void>();

  @override
  FlutterSecureStorage get secureStorage => storage;

  @override
  AuthState build() {
    Future<void>.microtask(() async {
      try {
        await initializeAuth();
      } finally {
        ready.complete();
      }
    });
    return const AuthState();
  }
}

/// Boots the notifier and returns the container after `_init` finished.
Future<ProviderContainer> bootCustodyApp(FlutterSecureStorage storage) async {
  final notifier = T2BootAuth(storage);
  final container = ProviderContainer(
    overrides: [
      authProvider.overrideWith(() => notifier),
      apiClientProvider.overrideWithValue(OfflineApi()),
    ],
  );
  addTearDown(container.dispose);
  container.read(authProvider);
  await notifier.ready.future;
  return container;
}
