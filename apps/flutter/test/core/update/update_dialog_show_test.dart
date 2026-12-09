import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/update/update_dialog.dart';
import 'package:brightpath/core/update/update_checker.dart';

import 'update_dialog_test_helpers.dart';

void main() {
  group('showUpdateDialog', () {
    testWidgets('does nothing when status is upToDate', (tester) async {
      const state = UpdateCheckState(
        status: UpdateStatus.upToDate,
        appVersion: '2.0.0',
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) {
              return ElevatedButton(
                onPressed: () => showUpdateDialog(context, state),
                child: const Text('Show'),
              );
            },
          ),
        ),
      );
      await tester.tap(find.text('Show'));
      await tester.pumpAndSettle();
      // No dialog shown
      expect(find.byType(AlertDialog), findsNothing);
    });

    testWidgets('shows force update AlertDialog', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: '0.5.0',
        result: makeResult(currentVersion: '2.0.0'),
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) {
              return ElevatedButton(
                onPressed: () => showUpdateDialog(context, state),
                child: const Text('Show'),
              );
            },
          ),
        ),
      );
      await tester.tap(find.text('Show'));
      await tester.pumpAndSettle();
      expect(find.byType(AlertDialog), findsOneWidget);
      expect(find.text('Update Required'), findsOneWidget);
    });

    testWidgets('shows optional update AlertDialog', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: makeResult(currentVersion: '2.0.0'),
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) {
              return ElevatedButton(
                onPressed: () => showUpdateDialog(context, state),
                child: const Text('Show'),
              );
            },
          ),
        ),
      );
      await tester.tap(find.text('Show'));
      await tester.pumpAndSettle();
      expect(find.byType(AlertDialog), findsOneWidget);
      expect(find.text('Update Available'), findsOneWidget);
    });

    testWidgets('optional update dialog has Not Now button', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: makeResult(currentVersion: '2.0.0'),
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) {
              return ElevatedButton(
                onPressed: () => showUpdateDialog(context, state),
                child: const Text('Show'),
              );
            },
          ),
        ),
      );
      await tester.tap(find.text('Show'));
      await tester.pumpAndSettle();
      expect(find.text('Not Now'), findsOneWidget);
    });

    testWidgets('tapping Not Now dismisses optional dialog', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: makeResult(currentVersion: '2.0.0'),
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) {
              return ElevatedButton(
                onPressed: () => showUpdateDialog(context, state),
                child: const Text('Show'),
              );
            },
          ),
        ),
      );
      await tester.tap(find.text('Show'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Not Now'));
      await tester.pumpAndSettle();
      expect(find.byType(AlertDialog), findsNothing);
    });
  });
}
