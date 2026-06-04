import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:brightpath/core/update/update_checker_cache.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('SharedPreferencesUpdateCheckerCache', () {
    test('readJson/readTimestamp return null when nothing cached', () async {
      SharedPreferences.setMockInitialValues({});
      final cache = SharedPreferencesUpdateCheckerCache();
      expect(await cache.readJson(), isNull);
      expect(await cache.readTimestamp(), isNull);
    });

    test('write then read round-trips json + timestamp', () async {
      SharedPreferences.setMockInitialValues({});
      final cache = SharedPreferencesUpdateCheckerCache();
      await cache.write('{"v":1}', 1717000000000);
      expect(await cache.readJson(), '{"v":1}');
      expect(await cache.readTimestamp(), 1717000000000);
    });

    test('reads values seeded by a prior run', () async {
      SharedPreferences.setMockInitialValues({
        'update_checker_last_result': '{"latest":"2.0.0"}',
        'update_checker_last_checked_at': 42,
      });
      final cache = SharedPreferencesUpdateCheckerCache();
      expect(await cache.readJson(), '{"latest":"2.0.0"}');
      expect(await cache.readTimestamp(), 42);
    });
  });
}
