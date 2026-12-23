// A token refresh of the same person, tenant and school keeps the offline copy
// (FR-003: only another owner purges it). Driven through the real session
// hydration and the app's own fence provider.
import 'dart:async';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/pull/offline_profile_gate.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:brightpath/features/offline_preload/providers/offline_preload_providers.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import '../../../helpers/fake_secure_storage.dart';
import 'projection_support.dart';

/// Answers identity, and can hold the answers to keep hydration in progress.
class _IdentityApi extends ApiClient {
  _IdentityApi() : super(storage: FakeSecureStorage());
  String school = 'school-1';
  Completer<void>? gate;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
    Map<String, String>? headers,
  }) async {
    await gate?.future;
    final Map<String, dynamic> body = switch (path) {
      '/auth/roles' => {
          'roles': ['teacher'],
        },
      '/users/me/profile' => {
          'id': 'user-1',
          'tenant_id': 'tenant-1',
          'organization_id': school,
        },
      _ => {'timezone': 'Africa/Nairobi'},
    };
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: body as T,
    );
  }
}

class _Auth extends AuthNotifier {
  _Auth(this.storage);
  final FlutterSecureStorage storage;
  @override
  FlutterSecureStorage get secureStorage => storage;
  @override
  AuthState build() => const AuthState();
}

Session _session() => Session(
      accessToken: 'access',
      refreshToken: 'refresh',
      tokenType: 'bearer',
      user: const User(
        id: 'user-1',
        appMetadata: {},
        userMetadata: {},
        aud: 'authenticated',
        createdAt: '2026-07-26T00:00:00Z',
      ),
    );

void main() {
  late AppDatabase db;
  late _IdentityApi api;
  late ProviderContainer container;
  late PullPartition signedIn;

  Future<void> settle() async {
    await pumpEventQueue();
    await container.read(partitionFenceSyncProvider.future);
  }

  Future<void> hydrate() =>
      container.read(authProvider.notifier).hydrateSession(_session());

  Future<int> rows() async => (await db.select(db.pulledRows).get()).length;

  setUp(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    db = AppDatabase(NativeDatabase.memory());
    api = _IdentityApi();
    container = ProviderContainer(
      overrides: [
        appDatabaseProvider.overrideWithValue(db),
        apiClientProvider.overrideWithValue(api),
        authProvider.overrideWith(() => _Auth(FakeSecureStorage())),
        offlineProfileGateProvider.overrideWithValue(true),
        pullProjectionApprovalProvider.overrideWithValue(testApproval),
      ],
    );
    container.listen(partitionFenceSyncProvider, (_, __) {});
    await hydrate();
    await settle();
    signedIn = container.read(activePreloadPartitionProvider)!;
    await container.read(pullPageSinkProvider).upsert(
      signedIn.key,
      'students',
      [
        {'id': 's1', 'first_name': 'A'},
      ],
    );
  });

  tearDown(() async {
    container.dispose();
    await db.close();
  });

  test(
    'BP-OFFLINE-PRELOAD-001: a token refresh of the same person, tenant and '
    'school keeps the offline copy',
    () async {
      final held = api.gate = Completer<void>();
      final refresh = hydrate();
      await settle();
      expect(container.read(authProvider).status, AuthStatus.unknown);
      expect(await rows(), 1);
      expect(container.read(partitionFenceProvider).active, signedIn);

      held.complete();
      await refresh;
      await settle();
      expect(container.read(authProvider).status, AuthStatus.authenticated);
      expect(container.read(partitionFenceProvider).active, signedIn);
      expect(await rows(), 1);
    },
  );

  test(
    'BP-OFFLINE-PRELOAD-001: a refresh that returns another school leaves the '
    'first school copy behind the fence',
    () async {
      api.school = 'school-2';
      await hydrate();
      await settle();
      final now = container.read(partitionFenceProvider).active;
      expect(now!.schoolId, 'school-2');
      expect(now, isNot(signedIn));
    },
  );

  test(
    'BP-OFFLINE-PRELOAD-001: losing the session during a refresh still purges '
    'the copy',
    () async {
      api.gate = Completer<void>();
      unawaited(hydrate());
      await settle();
      // The session ends while identity is still loading.
      container.read(authProvider.notifier).state = const AuthState(
        status: AuthStatus.unauthenticated,
      );
      await settle();

      expect(container.read(partitionFenceProvider).active, isNull);
      expect(await rows(), 0);
    },
  );
}
