// test/features/timetable/screens/timetable_screen_test_helpers.dart
//
// Shared helpers for TimetableScreen split tests.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/screens/timetable_screen.dart';

import '../../../helpers/fake_auth_notifier.dart';

Widget buildScreen(Future<TimetableFeed> future) {
  return ProviderScope(
    overrides: [
      // TimetableScreen opens on the tenant's current weekday, read through
      // `tenantClockProvider` -> the authenticated identity's timezone (a
      // teacher abroad must not land on the wrong school day). A signed-in
      // identity therefore has to exist; the real notifier would otherwise
      // reach Supabase.instance, which no widget test initialises.
      authProvider.overrideWith(
        () => FakeAuthNotifier(fakeRoles: const ['teacher']),
      ),
      timetableFeedProvider.overrideWith((_) => future),
    ],
    child: const MaterialApp(
      home: TimetableScreen(),
    ),
  );
}

Widget buildScreenData(List<Map<String, dynamic>> slots) {
  return buildScreen(Future.value(TimetableFeed.live(slots)));
}

Widget buildScreenCached(
  List<Map<String, dynamic>> slots,
  DateTime cachedAt,
) {
  return buildScreen(Future.value(TimetableFeed.cached(slots, cachedAt)));
}
