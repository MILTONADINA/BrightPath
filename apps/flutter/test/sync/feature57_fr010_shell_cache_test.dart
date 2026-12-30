// INV-VERIFY-024-CLASS: Enumerates every Dart file under lib and asserts the only SharedPreferences writers are the two reviewed public shell entries.
// Native evidence for feature 57 FR-010 (BP-OFFLINE-STORAGE-ARCHITECTURE-001):
// "plus a public shell cache only ... MUST NEVER return a generic
// authenticated response from cache".
//
// feature57_native_rows_b_2_test.dart proves the partitioned Drift store and
// checked the shell cache on the event cursor store alone. This file closes
// that gap for the native app as a whole:
//  1. the production ApiClient keeps no HTTP response cache: a repeated GET
//     of the same path, even one the server marks cacheable, reaches the
//     transport every time and returns the current server answer;
//  2. the only SharedPreferences writers in lib/ are the two public shell
//     entries (the pre-authentication version-check result and the opaque
//     event cursor), and driving both production writers leaves exactly
//     their keys, with no credential or business record in them. A new
//     preference writer anywhere in lib/ fails this test until it is
//     reviewed here (the class check for "public shell cache only").
//
// The title keeps NOT_PROVEN: the row's committed-intent clause runs on the
// intent store, whose production at-rest sealer is pending the native custody
// ADR (feature57_native_custody_prerequisite_test.dart).
//
// Real code under test: ApiClient (with its production interceptors),
// SharedPreferencesUpdateCheckerCache, SharedPreferencesEventCursorStore.
// Only the HTTP adapter and the preference platform channel are faked.

import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/realtime/event_feed_gateway.dart';
import 'package:brightpath/core/update/update_checker_cache.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../helpers/fake_secure_storage.dart';

const _req = 'BP-OFFLINE-STORAGE-ARCHITECTURE-001';

/// The reviewed public shell entries: file -> why it is public.
const _reviewedPreferenceWriters = {
  'lib/core/update/update_checker_cache.dart':
      'pre-authentication /app/version-check result',
  'lib/core/realtime/event_feed_gateway.dart':
      'opaque durable-event cursor, no payload',
};

final _preferenceWrite = RegExp(
  r'\.(setString|setInt|setBool|setDouble|setStringList)\(',
);

/// Answers every request with a counter so a cached replay is visible.
final class _CountingServer implements HttpClientAdapter {
  int hits = 0;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    hits++;
    return ResponseBody.fromString(
      jsonEncode({
        'success': true,
        'data': {'answer': hits},
      }),
      200,
      headers: const {
        Headers.contentTypeHeader: ['application/json'],
        'cache-control': ['public, max-age=3600'],
        'etag': ['"same"'],
      },
    );
  }
}

void main() {
  test(
    '$_req FR-010 NOT_PROVEN (committed-intent clause runs on the intent store whose production at-rest sealer is pending the native custody ADR): the production ApiClient serves no response '
    'from a cache, even one the server marks cacheable',
    () async {
      final client = ApiClient(storage: FakeSecureStorage());
      final server = _CountingServer();
      client.dio.httpClientAdapter = server;

      final first = await client.get<Map<String, dynamic>>('/students');
      final second = await client.get<Map<String, dynamic>>('/students');

      expect(server.hits, 2);
      expect((first.data!['data'] as Map)['answer'], 1);
      expect((second.data!['data'] as Map)['answer'], 2);
    },
  );

  test(
    '$_req FR-010 NOT_PROVEN (committed-intent clause runs on the intent store whose production at-rest sealer is pending the native custody ADR): the preference store holds only the reviewed '
    'public shell entries and no credential or business record',
    () async {
      // Inventory: every SharedPreferences write in lib/ is reviewed.
      final writers = <String>{};
      final productionSources = Directory('lib').listSync(recursive: true);
      for (final entity in productionSources) {
        if (entity is! File || !entity.path.endsWith('.dart')) continue;
        final source = entity.readAsStringSync();
        if (!source.contains('shared_preferences')) continue;
        if (_preferenceWrite.hasMatch(source)) {
          writers.add(entity.path.replaceAll(r'\', '/'));
        }
      }
      expect(writers, _reviewedPreferenceWriters.keys.toSet());

      // Behaviour: driving both production writers leaves exactly their
      // keys, holding public values only.
      SharedPreferences.setMockInitialValues({});
      await SharedPreferencesUpdateCheckerCache().write(
        jsonEncode({'currentVersion': '1.4.0', 'minimumVersion': '1.2.0'}),
        1700000000000,
      );
      await SharedPreferencesEventCursorStore(
        tenantId: 'tenant-1',
        userId: 'teacher-a',
      ).write('opaque-cursor_1');

      final prefs = await SharedPreferences.getInstance();
      expect(prefs.getKeys(), {
        'update_checker_last_result',
        'update_checker_last_checked_at',
        'brightpath_event_cursor_v1_tenant-1_teacher-a',
      });
      final stored = [
        for (final key in prefs.getKeys()) '${prefs.get(key)}',
      ].join('\n');
      for (final secret in ['Bearer', 'token', 'refresh', 'password']) {
        expect(stored.toLowerCase(), isNot(contains(secret.toLowerCase())));
      }
    },
  );
}
