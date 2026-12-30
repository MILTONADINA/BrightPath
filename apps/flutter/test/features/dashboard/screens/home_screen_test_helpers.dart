// test/features/dashboard/screens/home_screen_test_helpers.dart
//
// Shared helpers for HomeScreen split tests.

import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:brightpath/features/dashboard/screens/home_screen.dart';

Widget buildScreen({
  AsyncValue<Map<String, dynamic>> statsAsync = const AsyncValue.data({}),
}) {
  return ProviderScope(
    overrides: [
      dashboardStatsProvider.overrideWith((ref) {
        return statsAsync.when(
          data: (d) => Future.value(d),
          loading: () => Completer<Map<String, dynamic>>().future,
          error: (e, _) => Future.error(e),
        );
      }),
    ],
    child: const MaterialApp(home: HomeScreen()),
  );
}

Map<String, dynamic> fullStats() => {
      'totalStudents': 1250,
      'activeStudents': 1180,
      'totalClasses': 42,
      'totalStaff': 68,
      'attendanceRate': 94,
      'collectionRate': 87,
      'pendingInvites': 12,
    };
