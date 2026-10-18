// test/core/update/update_checker_coverage_test.dart
//
// Coverage-focused tests for update_checker.dart that exercise the parts the
// existing `update_checker_check_test.dart` / `update_checker_test.dart` do NOT
// reach:
//
//   * the PRODUCTION constructor `UpdateChecker(ApiClient api)` — in
//     particular the `_fetch` closure that calls `api.get('/app/version-check')`
//     and returns `response.data` (lines 39-48 of the source);
//   * the production wiring of the version provider (package_info_plus) and the
//     SharedPreferences-backed cache;
//   * the Riverpod providers `updateCheckerProvider` and
//     `updateCheckStateProvider`.
//
// Network is faked by subclassing ApiClient (super(storage: FakeSecureStorage()))
// and overriding `get`. No real sockets, Supabase, or platform channels (beyond
// the in-memory SharedPreferences / package_info mocks) are touched.

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/update/update_checker.dart';

import '../../helpers/fake_secure_storage.dart';

/// An [ApiClient] whose `get` returns a canned [Response] (or throws) instead
/// of hitting the network. Records the path + query parameters so we can assert
/// the production `_fetch` closure wires the request correctly.
class _RecordingApiClient extends ApiClient {
  _RecordingApiClient({
    this.data,
    this.shouldThrow = false,
  }) : super(storage: FakeSecureStorage());

  /// Body returned as `response.data`. When null, the closure gets `null`.
  final Map<String, dynamic>? data;
  final bool shouldThrow;

  String? lastPath;
  Map<String, dynamic>? lastQuery;
  int getCalls = 0;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    getCalls++;
    lastPath = path;
    lastQuery = queryParameters;
    if (shouldThrow) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'network unreachable',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: data as T?,
    );
  }
}

/// Builds a [ProviderContainer] whose `apiClientProvider` is overridden with the
/// supplied recording client, so `updateCheckerProvider` constructs the
/// PRODUCTION [UpdateChecker] over a fake network.
ProviderContainer _container(_RecordingApiClient api) {
  final container = ProviderContainer(
    overrides: [apiClientProvider.overrideWithValue(api)],
  );
  addTearDown(container.dispose);
  return container;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    // Fresh in-memory prefs each test so the cache starts empty (forces the
    // network path through the production `_fetch` closure).
    SharedPreferences.setMockInitialValues({});
    // Drive the production `_versionProvider` (package_info_plus) deterministically.
    PackageInfo.setMockInitialValues(
      appName: 'BrightPath',
      packageName: 'app.brightpath',
      version: '1.0.0',
      buildNumber: '1',
      buildSignature: '',
    );
  });

  group('updateCheckerProvider (production constructor wiring)', () {
    test('builds an UpdateChecker over the overridden ApiClient', () {
      final api = _RecordingApiClient(
        data: {
          'currentVersion': '1.0.0',
          'minimumVersion': '1.0.0',
          'updateUrl': 'https://example.com',
          'isForceUpdate': false,
        },
      );
      final container = _container(api);

      final checker = container.read(updateCheckerProvider);
      expect(checker, isA<UpdateChecker>());
    });

    test('provider returns the same instance on repeated reads (cached)', () {
      final api = _RecordingApiClient(
        data: const {
          'currentVersion': '1.0.0',
          'minimumVersion': '1.0.0',
          'updateUrl': '',
          'isForceUpdate': false,
        },
      );
      final container = _container(api);

      final first = container.read(updateCheckerProvider);
      final second = container.read(updateCheckerProvider);
      expect(identical(first, second), isTrue);
    });
  });

  group('production _fetch closure (api.get → response.data)', () {
    test('hits /app/version-check with platform + currentVersion query',
        () async {
      final api = _RecordingApiClient(
        data: {
          'currentVersion': '1.0.0',
          'minimumVersion': '1.0.0',
          'updateUrl': 'https://example.com',
          'isForceUpdate': false,
        },
      );
      final container = _container(api);

      final state = await container.read(updateCheckerProvider).check();

      expect(api.getCalls, 1);
      expect(api.lastPath, '/app/version-check');
      expect(api.lastQuery, isNotNull);
      // The strip-+build logic means currentVersion is the plain semver.
      expect(api.lastQuery!['currentVersion'], '1.0.0');
      // Platform label is resolved from defaultTargetPlatform — non-empty.
      expect(api.lastQuery!['platform'], isA<String>());
      expect((api.lastQuery!['platform'] as String).isNotEmpty, isTrue);
      // App 1.0.0 == current/minimum 1.0.0 → up to date.
      expect(state.status, UpdateStatus.upToDate);
      expect(state.appVersion, '1.0.0');
    });

    test('optionalUpdate when backend reports a newer current version',
        () async {
      final api = _RecordingApiClient(
        data: {
          'currentVersion': '2.5.0',
          'minimumVersion': '1.0.0',
          'updateUrl': 'https://example.com/dl',
          'isForceUpdate': false,
        },
      );
      final container = _container(api);

      final state = await container.read(updateCheckerProvider).check();
      expect(state.status, UpdateStatus.optionalUpdate);
      expect(state.result, isNotNull);
      expect(state.result!.currentVersion, '2.5.0');
    });

    test('forceUpdate when app is below the minimum version', () async {
      PackageInfo.setMockInitialValues(
        appName: 'BrightPath',
        packageName: 'app.brightpath',
        version: '0.9.0',
        buildNumber: '1',
        buildSignature: '',
      );
      final api = _RecordingApiClient(
        data: {
          'currentVersion': '2.0.0',
          'minimumVersion': '1.0.0',
          'updateUrl': 'https://example.com/dl',
          'isForceUpdate': true,
        },
      );
      final container = _container(api);

      final state = await container.read(updateCheckerProvider).check();
      expect(state.status, UpdateStatus.forceUpdate);
      expect(state.appVersion, '0.9.0');
    });

    test('null response.data is reported as unavailable', () async {
      final api = _RecordingApiClient(data: null);
      final container = _container(api);

      await expectLater(
        container.read(updateCheckerProvider).check(),
        throwsA(isA<VersionCheckUnavailable>()),
      );
      expect(api.getCalls, 1);
    });

    test('network exception with no evidence is reported as unavailable',
        () async {
      final api = _RecordingApiClient(shouldThrow: true);
      final container = _container(api);

      await expectLater(
        container.read(updateCheckerProvider).check(),
        throwsA(isA<VersionCheckUnavailable>()),
      );
      expect(api.getCalls, 1);
    });

    test('strips +build suffix from package_info version before querying',
        () async {
      PackageInfo.setMockInitialValues(
        appName: 'BrightPath',
        packageName: 'app.brightpath',
        version: '1.2.3+99',
        buildNumber: '99',
        buildSignature: '',
      );
      final api = _RecordingApiClient(
        data: {
          'currentVersion': '1.2.3',
          'minimumVersion': '1.0.0',
          'updateUrl': '',
          'isForceUpdate': false,
        },
      );
      final container = _container(api);

      final state = await container.read(updateCheckerProvider).check();
      expect(api.lastQuery!['currentVersion'], '1.2.3');
      expect(state.appVersion, '1.2.3');
    });
  });

  group('production cache round-trip (SharedPreferences-backed)', () {
    test('persists the result and serves it on the next call without refetch',
        () async {
      final api = _RecordingApiClient(
        data: {
          'currentVersion': '3.0.0',
          'minimumVersion': '1.0.0',
          'updateUrl': 'https://example.com',
          'isForceUpdate': false,
        },
      );
      final container = _container(api);
      final checker = container.read(updateCheckerProvider);

      final first = await checker.check();
      expect(first.status, UpdateStatus.optionalUpdate);
      expect(api.getCalls, 1);

      // Second call within the 1-hour interval should read the freshly-written
      // SharedPreferences cache instead of calling the network again.
      final second = await checker.check();
      expect(second.status, UpdateStatus.optionalUpdate);
      expect(api.getCalls, 1, reason: 'cache hit should skip the network');
    });
  });

  group('updateCheckStateProvider', () {
    test('resolves the production check() result via FutureProvider', () async {
      final api = _RecordingApiClient(
        data: {
          'currentVersion': '1.0.0',
          'minimumVersion': '1.0.0',
          'updateUrl': '',
          'isForceUpdate': false,
        },
      );
      final container = _container(api);

      final state = await container.read(updateCheckStateProvider.future);
      expect(state, isA<UpdateCheckState>());
      expect(state.status, UpdateStatus.upToDate);
      expect(state.appVersion, '1.0.0');
    });

    test('emits unavailable without Riverpod retrying the request', () async {
      final api = _RecordingApiClient(shouldThrow: true);
      final container = _container(api);

      await expectLater(
        container.read(updateCheckStateProvider.future),
        throwsA(isA<VersionCheckUnavailable>()),
      );
      expect(api.getCalls, 1);
    });
  });
}
