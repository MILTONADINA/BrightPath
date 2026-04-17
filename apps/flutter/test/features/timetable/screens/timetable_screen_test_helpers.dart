// test/features/timetable/screens/timetable_screen_test_helpers.dart
//
// Shared helpers for TimetableScreen split tests.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:brightpath/features/timetable/screens/timetable_screen.dart';

Widget buildScreen(Future<List<Map<String, dynamic>>> future) {
  return ProviderScope(
    overrides: [
      timetableProvider.overrideWith((_) => future),
    ],
    child: const MaterialApp(
      home: TimetableScreen(),
    ),
  );
}

Widget buildScreenData(List<Map<String, dynamic>> slots) {
  return buildScreen(Future.value(slots));
}
