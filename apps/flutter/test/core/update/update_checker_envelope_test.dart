// Regression test for Finding F-006:
//   The production UpdateChecker._fetch returned the raw backend envelope
//   {success, data, meta}. VersionCheckResult.fromJson then read
//   json['currentVersion'] (which lives under data['data']) → null as String →
//   TypeError → caught in check() → UpdateStatus.upToDate. The forced-update
//   kill-switch was therefore silently dead in production while every unit test
//   passed because the fixtures fed the UNWRAPPED shape.
//
// These tests feed the EXACT live envelope shape (copied from
//   curl http://localhost:3000/api/v1/app/version-check) through check() and
// assert the force/optional/up-to-date decision is reached — i.e. the envelope
// is unwrapped before fromJson.
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/update/update_checker.dart';

/// In-memory cache so check() never touches SharedPreferences.
class FakeUpdateCheckerCache implements UpdateCheckerCache {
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

/// The exact wrapped body the backend returns for GET /app/version-check.
Map<String, dynamic> _liveEnvelope({
  String currentVersion = '1.0.0',
  String minimumVersion = '1.0.0',
  bool isForceUpdate = true,
}) =>
    {
      'success': true,
      'data': {
        'currentVersion': currentVersion,
        'minimumVersion': minimumVersion,
        'updateUrl': 'https://play.google.com/store/apps/details?id=x',
        'isForceUpdate': isForceUpdate,
      },
      'meta': {'timestamp': '2026-06-11T00:00:00.000Z'},
    };

void main() {
  group('F-006 — UpdateChecker.unwrapEnvelope', () {
    test('returns the inner data map of a standard envelope', () {
      final inner = UpdateChecker.unwrapEnvelope(_liveEnvelope());
      expect(inner, isNotNull);
      expect(inner!['currentVersion'], '1.0.0');
      expect(inner['minimumVersion'], '1.0.0');
      expect(inner['isForceUpdate'], isTrue);
    });

    test('returns a flat (unwrapped) object unchanged', () {
      final flat = {
        'currentVersion': '2.0.0',
        'minimumVersion': '1.0.0',
        'updateUrl': 'u',
      };
      expect(UpdateChecker.unwrapEnvelope(flat), same(flat));
    });

    test('null body returns null', () {
      expect(UpdateChecker.unwrapEnvelope(null), isNull);
    });
  });

  group('F-006 — check() against the LIVE wrapped envelope', () {
    test('app below minimumVersion → forceUpdate (was silently upToDate)',
        () async {
      final checker = UpdateChecker.withDeps(
        versionProvider: () async => '0.9.0',
        cache: FakeUpdateCheckerCache(),
        // Production wiring unwraps the envelope; the fetch double here returns
        // the wrapped shape AFTER unwrapping, exactly as the real _fetch does.
        fetch: (platform, version) async =>
            UpdateChecker.unwrapEnvelope(_liveEnvelope()),
        platform: () => 'android',
      );

      final state = await checker.check();
      expect(
        state.status,
        UpdateStatus.forceUpdate,
        reason: 'app 0.9.0 < minimum 1.0.0 must force update',
      );
      expect(state.result, isNotNull);
      expect(state.result!.minimumVersion, '1.0.0');
    });

    test('a NON-unwrapped envelope is rejected as unavailable', () async {
      // This is the bug: if the raw envelope reaches fromJson, the version keys
      // are null and parsing fails. We prove the wrapped shape is unparseable
      // so the unwrap above is load-bearing, not cosmetic; UNKNOWN must never
      // be mislabeled as the affirmative upToDate result.
      final checker = UpdateChecker.withDeps(
        versionProvider: () async => '0.9.0',
        cache: FakeUpdateCheckerCache(),
        fetch: (platform, version) async =>
            _liveEnvelope(), // raw, NOT unwrapped
        platform: () => 'android',
      );

      await expectLater(
        checker.check(),
        throwsA(isA<VersionCheckUnavailable>()),
      );
    });

    test('app at currentVersion → upToDate', () async {
      final checker = UpdateChecker.withDeps(
        versionProvider: () async => '1.0.0',
        cache: FakeUpdateCheckerCache(),
        fetch: (platform, version) async => UpdateChecker.unwrapEnvelope(
          _liveEnvelope(currentVersion: '1.0.0', minimumVersion: '1.0.0'),
        ),
        platform: () => 'android',
      );
      final state = await checker.check();
      expect(state.status, UpdateStatus.upToDate);
    });

    test('app between minimum and current → optionalUpdate', () async {
      final checker = UpdateChecker.withDeps(
        versionProvider: () async => '1.2.0',
        cache: FakeUpdateCheckerCache(),
        fetch: (platform, version) async => UpdateChecker.unwrapEnvelope(
          _liveEnvelope(
            currentVersion: '2.0.0',
            minimumVersion: '1.0.0',
            isForceUpdate: false,
          ),
        ),
        platform: () => 'android',
      );
      final state = await checker.check();
      expect(state.status, UpdateStatus.optionalUpdate);
    });
  });
}
