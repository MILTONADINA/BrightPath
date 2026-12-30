import 'dart:async';

import 'package:brightpath/startup_recovery.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('failed critical initialization cannot open the business app',
      (tester) async {
    var initialized = false;
    var attempts = 0;
    var readyCalls = 0;
    await startWithCriticalRecovery(
      initialize: () async {
        attempts++;
        if (!initialized) throw StateError('private-platform-details');
      },
      onReady: () async {
        readyCalls++;
        runApp(const MaterialApp(home: Text('Ready')));
      },
    );
    await tester.pumpAndSettle();
    expect(attempts, 1);
    expect(readyCalls, 0);
    expect(find.textContaining('private-platform-details'), findsNothing);
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(attempts, 2);
    expect(readyCalls, 0);
    initialized = true;
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(attempts, 3);
    expect(readyCalls, 1);
    expect(find.text('Ready'), findsOneWidget);
  });

  testWidgets('retry is explicit and only one attempt can run', (tester) async {
    final pending = Completer<void>();
    var attempts = 0;
    await tester.pumpWidget(
      StartupRecovery(
        onRetry: () {
          attempts++;
          return pending.future;
        },
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Error'), findsOneWidget);
    expect(attempts, 0);
    final action =
        tester.widget<FilledButton>(find.byType(FilledButton)).onPressed!;
    action();
    action();
    await tester.pump();
    expect(attempts, 1);
    expect(find.byType(FilledButton), findsNothing);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    pending.completeError(StateError('secret-credential-fixture'));
    await tester.pumpAndSettle();
    expect(find.text('Retry'), findsOneWidget);
    expect(find.textContaining('secret-credential-fixture'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('successful retry can replace recovery with the ready app',
      (tester) async {
    await tester.pumpWidget(
      StartupRecovery(
        onRetry: () async {
          runApp(const MaterialApp(home: Text('Ready application')));
        },
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(find.text('Ready application'), findsOneWidget);
    expect(find.byType(StartupRecovery), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('completion after disposal does not update a dead surface',
      (tester) async {
    final pending = Completer<void>();
    await tester.pumpWidget(StartupRecovery(onRetry: () => pending.future));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Retry'));
    await tester.pumpWidget(const SizedBox());
    pending.complete();
    await tester.pump();
    expect(tester.takeException(), isNull);
  });
}
