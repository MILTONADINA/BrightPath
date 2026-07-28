// test/features/timetable/screens/timetable_screen_test_helpers.dart
//
// Shared helpers for TimetableScreen split tests.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/screens/timetable_screen.dart';

Widget buildScreen(Future<TimetableFeed> future) {
  return ProviderScope(
    overrides: [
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
