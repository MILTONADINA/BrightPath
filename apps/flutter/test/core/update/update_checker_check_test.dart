import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/update/update_checker.dart';

/// Plain in-memory cache that satisfies [UpdateCheckerCache] without
/// touching SharedPreferences (i.e. without the
/// `MissingPluginException` you get from the platform channel in unit
/// tests).
class _FakeCache implements UpdateCheckerCache {
  String? json;
  int? timestamp;

  @override
  Future<String?> readJson() async => json;

  @override
  Future<int?> readTimestamp() async => timestamp;

  @override
  Future<void> write(String json, int timestampMs) async {
    this.json = json;
    timestamp = timestampMs;
  }
}

UpdateChecker _build({
  String version = '1.0.0',
  String platform = 'android',
  required _FakeCache cache,
  required Future<Map<String, dynamic>?> Function(String, String) fetch,
}) {
  return UpdateChecker.withDeps(
    versionProvider: () async => version,
    cache: cache,
    fetch: fetch,
    platform: () => platform,
  );
}

void main() {
  group('UpdateChecker.check — fresh result', () {
    test('returns upToDate when current version matches latest', () async {
      final cache = _FakeCache();
      final checker = _build(
        cache: cache,
        fetch: (_, __) async => {
          'currentVersion': '1.0.0',
          'minimumVersion': '1.0.0',
          'updateUrl': 'https://example.com/download',
          'isForceUpdate': false,
        },
      );

      final state = await checker.check();
      expect(state.status, UpdateStatus.upToDate);
      expect(state.appVersion, '1.0.0');
      expect(cache.json, isNotNull);
      expect(cache.timestamp, isNotNull);
    });

    test('returns optionalUpdate when newer version exists', () async {
      final checker = _build(
        cache: _FakeCache(),
        fetch: (_, __) async => {
          'currentVersion': '2.0.0',
          'minimumVersion': '1.0.0',
          'updateUrl': 'https://example.com/download',
          'isForceUpdate': false,
        },
      );

      final state = await checker.check();
      expect(state.status, UpdateStatus.optionalUpdate);
    });

    test('returns forceUpdate when below minimum required', () async {
      final checker = _build(
        version: '0.9.0',
        cache: _FakeCache(),
        fetch: (_, __) async => {
          'currentVersion': '2.0.0',
          'minimumVersion': '1.0.0',
          'updateUrl': 'https://example.com/download',
          'isForceUpdate': true,
        },
      );

      final state = await checker.check();
      expect(state.status, UpdateStatus.forceUpdate);
    });

    test('strips +build suffix from version string', () async {
      String? receivedVersion;
      final checker = _build(
        version: '1.2.3+42',
        cache: _FakeCache(),
        fetch: (platform, currentVersion) async {
          receivedVersion = currentVersion;
          return {
            'currentVersion': '1.2.3',
            'minimumVersion': '1.0.0',
            'updateUrl': 'https://example.com',
            'isForceUpdate': false,
          };
        },
      );

      final state = await checker.check();
      expect(state.appVersion, '1.2.3');
      expect(receivedVersion, '1.2.3');
    });

    test('forwards platform label to fetch', () async {
      String? capturedPlatform;
      final checker = _build(
        platform: 'ios',
        cache: _FakeCache(),
        fetch: (platform, _) async {
          capturedPlatform = platform;
          return {
            'currentVersion': '1.0.0',
            'minimumVersion': '1.0.0',
            'updateUrl': '',
            'isForceUpdate': false,
          };
        },
      );

      await checker.check();
      expect(capturedPlatform, 'ios');
    });
  });

  group('UpdateChecker.check — cache behaviour', () {
    test('returns cached result when within check interval', () async {
      // Cache populated 30 minutes ago — under the 1-hour threshold.
      final thirtyMinAgo = DateTime.now().subtract(const Duration(minutes: 30));
      // App is 1.0.0; cached current is 5.0.0, minimum is 0.5.0 — so we
      // expect an optional (not force) update.
      final cache = _FakeCache()
        ..json = jsonEncode({
          'currentVersion': '5.0.0',
          'minimumVersion': '0.5.0',
          'updateUrl': 'https://example.com',
          'isForceUpdate': false,
        })
        ..timestamp = thirtyMinAgo.millisecondsSinceEpoch;

      bool fetchCalled = false;
      final checker = _build(
        cache: cache,
        fetch: (_, __) async {
          fetchCalled = true;
          return null;
        },
      );

      final state = await checker.check();
      // App is at 1.0.0, cache says current is 5.0.0 → optional update.
      expect(state.status, UpdateStatus.optionalUpdate);
      expect(fetchCalled, isFalse);
    });

    test('falls through to network when cache is older than interval',
        () async {
      // Cache populated 2 hours ago — past the 1-hour threshold.
      final twoHoursAgo = DateTime.now().subtract(const Duration(hours: 2));
      final cache = _FakeCache()
        ..json = jsonEncode({
          'currentVersion': '5.0.0',
          'minimumVersion': '5.0.0',
          'updateUrl': '',
          'isForceUpdate': false,
        })
        ..timestamp = twoHoursAgo.millisecondsSinceEpoch;

      bool fetchCalled = false;
      final checker = _build(
        cache: cache,
        fetch: (_, __) async {
          fetchCalled = true;
          return {
            'currentVersion': '1.0.0',
            'minimumVersion': '1.0.0',
            'updateUrl': '',
            'isForceUpdate': false,
          };
        },
      );

      final state = await checker.check();
      expect(fetchCalled, isTrue);
      expect(state.status, UpdateStatus.upToDate);
    });

    test('falls through to network when cache JSON is corrupt', () async {
      final fiveMinAgo = DateTime.now().subtract(const Duration(minutes: 5));
      final cache = _FakeCache()
        ..json = '{"not valid json'
        ..timestamp = fiveMinAgo.millisecondsSinceEpoch;

      bool fetchCalled = false;
      final checker = _build(
        cache: cache,
        fetch: (_, __) async {
          fetchCalled = true;
          return {
            'currentVersion': '1.0.0',
            'minimumVersion': '1.0.0',
            'updateUrl': '',
            'isForceUpdate': false,
          };
        },
      );

      final state = await checker.check();
      expect(fetchCalled, isTrue);
      expect(state.status, UpdateStatus.upToDate);
    });

    test('falls through to network when cache has no JSON entry', () async {
      // Timestamp is fresh but the JSON column is missing — could happen if
      // SharedPreferences was cleared between writes.
      final fiveMinAgo = DateTime.now().subtract(const Duration(minutes: 5));
      final cache = _FakeCache()..timestamp = fiveMinAgo.millisecondsSinceEpoch;

      bool fetchCalled = false;
      final checker = _build(
        cache: cache,
        fetch: (_, __) async {
          fetchCalled = true;
          return {
            'currentVersion': '1.0.0',
            'minimumVersion': '1.0.0',
            'updateUrl': '',
            'isForceUpdate': false,
          };
        },
      );

      await checker.check();
      expect(fetchCalled, isTrue);
    });
  });

  group('UpdateChecker.check — failure handling', () {
    test('reports unavailable when fetch throws and no evidence exists',
        () async {
      final checker = _build(
        cache: _FakeCache(),
        fetch: (_, __) async => throw StateError('network unreachable'),
      );

      await expectLater(
        checker.check(),
        throwsA(isA<VersionCheckUnavailable>()),
      );
    });

    test('reports unavailable when fetch returns null', () async {
      final checker = _build(
        cache: _FakeCache(),
        fetch: (_, __) async => null,
      );

      await expectLater(
        checker.check(),
        throwsA(isA<VersionCheckUnavailable>()),
      );
    });

    test('uses stale cached force-update evidence during an outage', () async {
      final cache = _FakeCache()
        ..json = jsonEncode({
          'currentVersion': '3.0.0',
          'minimumVersion': '2.0.0',
          'updateUrl': 'https://example.com/update',
          'isForceUpdate': true,
        })
        ..timestamp = DateTime.now()
            .subtract(const Duration(days: 30))
            .millisecondsSinceEpoch;
      final checker = _build(
        cache: cache,
        fetch: (_, __) async => throw StateError('network unreachable'),
      );

      final state = await checker.check();
      expect(state.status, UpdateStatus.forceUpdate);
      expect(state.result?.minimumVersion, '2.0.0');
    });
  });
}
