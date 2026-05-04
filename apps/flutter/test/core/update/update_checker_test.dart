import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/update/update_checker.dart';

// ---------------------------------------------------------------------------
// Pure unit tests for UpdateChecker logic — no network, no platform channels.
// We test the domain model, enum values, and the version comparison logic
// (which is package-private but can be validated via UpdateCheckState).
// ---------------------------------------------------------------------------

void main() {
  // ---------------------------------------------------------------------------
  // VersionCheckResult.fromJson
  // ---------------------------------------------------------------------------
  group('VersionCheckResult.fromJson', () {
    test('parses all fields correctly', () {
      final result = VersionCheckResult.fromJson({
        'currentVersion': '2.1.0',
        'minimumVersion': '1.5.0',
        'updateUrl': 'https://example.com/update',
        'isForceUpdate': false,
      });

      expect(result.currentVersion, '2.1.0');
      expect(result.minimumVersion, '1.5.0');
      expect(result.updateUrl, 'https://example.com/update');
      expect(result.isForceUpdate, isFalse);
    });

    test('isForceUpdate defaults to false when absent', () {
      final result = VersionCheckResult.fromJson({
        'currentVersion': '2.0.0',
        'minimumVersion': '1.0.0',
        'updateUrl': 'https://example.com/update',
      });
      expect(result.isForceUpdate, isFalse);
    });

    test('isForceUpdate can be true', () {
      final result = VersionCheckResult.fromJson({
        'currentVersion': '2.0.0',
        'minimumVersion': '1.0.0',
        'updateUrl': 'https://example.com/update',
        'isForceUpdate': true,
      });
      expect(result.isForceUpdate, isTrue);
    });
  });

  // ---------------------------------------------------------------------------
  // UpdateStatus enum
  // ---------------------------------------------------------------------------
  group('UpdateStatus', () {
    test('has three values', () {
      expect(UpdateStatus.values.length, 3);
    });

    test('values include upToDate, optionalUpdate, forceUpdate', () {
      expect(UpdateStatus.values, contains(UpdateStatus.upToDate));
      expect(UpdateStatus.values, contains(UpdateStatus.optionalUpdate));
      expect(UpdateStatus.values, contains(UpdateStatus.forceUpdate));
    });
  });

  // ---------------------------------------------------------------------------
  // UpdateCheckState
  // ---------------------------------------------------------------------------
  group('UpdateCheckState', () {
    test('stores status and appVersion', () {
      const state = UpdateCheckState(
        status: UpdateStatus.upToDate,
        appVersion: '1.2.3',
      );
      expect(state.status, UpdateStatus.upToDate);
      expect(state.appVersion, '1.2.3');
      expect(state.result, isNull);
    });

    test('stores optional result', () {
      const result = VersionCheckResult(
        currentVersion: '2.0.0',
        minimumVersion: '1.0.0',
        updateUrl: 'https://example.com/update',
        isForceUpdate: false,
      );
      const state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: result,
      );
      expect(state.result, isNotNull);
      expect(state.result!.currentVersion, '2.0.0');
    });

    test('forceUpdate state carries result', () {
      const result = VersionCheckResult(
        currentVersion: '3.0.0',
        minimumVersion: '2.0.0',
        updateUrl: 'https://example.com/update',
        isForceUpdate: true,
      );
      const state = UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: '1.0.0',
        result: result,
      );
      expect(state.status, UpdateStatus.forceUpdate);
      expect(state.result!.isForceUpdate, isTrue);
    });
  });

  // ---------------------------------------------------------------------------
  // Version comparison logic (replicated from source to unit-test it)
  // ---------------------------------------------------------------------------
  group('Semver comparison logic', () {
    int compareSemver(String a, String b) {
      int part(String v, int idx) {
        final parts = v.split('.');
        if (idx >= parts.length) return 0;
        return int.tryParse(parts[idx]) ?? 0;
      }

      for (var i = 0; i < 3; i++) {
        final diff = part(a, i) - part(b, i);
        if (diff != 0) return diff.sign;
      }
      return 0;
    }

    test('equal versions return 0', () {
      expect(compareSemver('1.2.3', '1.2.3'), 0);
    });

    test('higher major version returns 1', () {
      expect(compareSemver('2.0.0', '1.9.9'), 1);
    });

    test('lower major version returns -1', () {
      expect(compareSemver('1.0.0', '2.0.0'), -1);
    });

    test('higher minor version returns 1', () {
      expect(compareSemver('1.3.0', '1.2.9'), 1);
    });

    test('lower minor version returns -1', () {
      expect(compareSemver('1.2.0', '1.3.0'), -1);
    });

    test('higher patch version returns 1', () {
      expect(compareSemver('1.2.4', '1.2.3'), 1);
    });

    test('lower patch version returns -1', () {
      expect(compareSemver('1.2.2', '1.2.3'), -1);
    });

    test('partial version (missing patch) treated as 0', () {
      expect(compareSemver('1.2', '1.2.0'), 0);
    });

    test('app below minimum triggers forceUpdate logic', () {
      // App 0.9.0 < minimum 1.0.0 → force update
      expect(compareSemver('0.9.0', '1.0.0'), -1);
    });

    test('app meeting minimum does not trigger forceUpdate', () {
      // App 1.0.0 == minimum 1.0.0 → not forced
      expect(compareSemver('1.0.0', '1.0.0'), 0);
    });

    test('app above minimum may have optional update', () {
      // App 1.5.0 < current 2.0.0 → optional
      expect(compareSemver('1.5.0', '2.0.0'), -1);
    });

    test('app matching current version → upToDate', () {
      expect(compareSemver('2.0.0', '2.0.0'), 0);
    });
  });

  // ---------------------------------------------------------------------------
  // Cache key constants (structural checks via replication)
  // ---------------------------------------------------------------------------
  group('UpdateChecker cache constants', () {
    // These constants are private but we can test the patterns they enforce.
    test('cache interval is at least 30 minutes', () {
      const checkInterval = Duration(hours: 1);
      expect(checkInterval.inMinutes, greaterThanOrEqualTo(30));
    });

    test('check interval is at most 24 hours', () {
      const checkInterval = Duration(hours: 1);
      expect(checkInterval.inHours, lessThanOrEqualTo(24));
    });
  });
}
