// Feature 27 US-27.4 (Screen Requirements "an Offline section"): the native
// Offline section is reachable from the teacher home. Tapping the localized
// Offline entry lands on OfflineSectionScreen; the entry has a 48 dp touch
// target and a screen-reader label.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:brightpath/core/database/daos/offline_operation_records_dao.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/router/offline_routes.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_entries.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_screen.dart';
import 'package:brightpath/features/offline/presentation/widgets/offline_entry_tile.dart';

const _noAdmissions = NativeOfflineBoundary(
  profileId: 'TEST_NATIVE_NONE',
  operations: [],
);

Widget _app() {
  final router = GoRouter(
    initialLocation: '/home',
    routes: [
      GoRoute(
        path: '/home',
        builder: (_, __) => const Scaffold(
          body: Padding(
            padding: EdgeInsets.all(16),
            child: OfflineEntryTile(),
          ),
        ),
      ),
      ...offlineRoutes,
    ],
  );
  return ProviderScope(
    overrides: [
      nativeOfflineBoundaryProvider.overrideWithValue(_noAdmissions),
      isOnlineProvider.overrideWithValue(true),
      offlineOperationCountsProvider.overrideWith(
        (_) => Stream.value(const <String, OfflineOperationCounts>{}),
      ),
    ],
    child: MaterialApp.router(
      theme: ThemeData(useMaterial3: true),
      routerConfig: router,
    ),
  );
}

void main() {
  testWidgets('US-27.4 tapping the Offline entry lands on OfflineSectionScreen',
      (tester) async {
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();

    expect(find.text('Offline'), findsOneWidget);
    expect(find.byType(OfflineSectionScreen), findsNothing);

    await tester.tap(find.byKey(const Key('offline-entry')));
    await tester.pumpAndSettle();

    expect(find.byType(OfflineSectionScreen), findsOneWidget);
  });

  testWidgets('US-27.4 Offline entry has a 48 dp target and a semantics label',
      (tester) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();

    final size = tester.getSize(find.byKey(const Key('offline-entry')));
    expect(size.height, greaterThanOrEqualTo(48));
    expect(find.bySemanticsLabel('Open the Offline section'), findsOneWidget);
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    handle.dispose();
  });
}
