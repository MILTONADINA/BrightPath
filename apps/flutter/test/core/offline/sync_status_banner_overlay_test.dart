// test/core/offline/sync_status_banner_overlay_test.dart
//
// The app mounts [SyncStatusBanner] in `MaterialApp.builder`, above the
// Navigator and therefore above every Overlay. The failure banner has a
// tooltip, so it must bring its own.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/sync_status_banner.dart';

import '../../helpers/fake_auth_notifier.dart';

void main() {
  testWidgets(
      'failed changes render in the app mount (MaterialApp.builder) and the '
      'Dismiss tooltip works', (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(
            () => FakeAuthNotifier(fakeUserId: 'user-a'),
          ),
          syncStateProvider.overrideWithValue(const SyncState(failedCount: 1)),
          syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
        ],
        child: MaterialApp(
          builder: (context, child) => SyncStatusBanner(child: child!),
          home: const Scaffold(body: Text('App Content')),
        ),
      ),
    );
    await tester.pump();

    expect(tester.takeException(), isNull);
    expect(find.text('App Content'), findsOneWidget);
    expect(find.textContaining("1 change couldn't sync"), findsOneWidget);

    await tester.longPress(find.byIcon(Icons.close));
    await tester.pump(const Duration(seconds: 1));
    expect(tester.takeException(), isNull);
    expect(find.text('Dismiss'), findsOneWidget);
    await tester.pumpAndSettle(const Duration(seconds: 2));
  });
}
