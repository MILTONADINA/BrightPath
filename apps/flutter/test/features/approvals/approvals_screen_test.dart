import 'package:brightpath/features/approvals/screens/approvals_screen.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  testWidgets('first-school approvals explain refusal without decision actions',
      (tester) async {
    tester.view.physicalSize = const Size(320, 480);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      MaterialApp(
        theme: ThemeData(useMaterial3: true),
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context).copyWith(
            textScaler: const TextScaler.linear(2),
          ),
          child: child!,
        ),
        home: const ApprovalsScreen(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Approvals'), findsOneWidget);
    expect(find.text('No approval operations enabled'), findsOneWidget);
    expect(
      find.text('This release profile does not enable approvals on this phone. '
          'You cannot submit decisions or save approval drafts here.'),
      findsOneWidget,
    );
    expect(
      find.ancestor(
        of: find.byType(SingleChildScrollView),
        matching: find.byType(SafeArea),
      ),
      findsOneWidget,
    );
    expect(find.byType(SingleChildScrollView), findsOneWidget);
    final semantics = tester.ensureSemantics();
    final status = tester.widget<Semantics>(
      find.byKey(const Key('approvals-unavailable')),
    );
    try {
      expect(status.properties.liveRegion, isTrue);
    } finally {
      semantics.dispose();
    }
    expect(find.byType(FilledButton), findsNothing);
    expect(find.byType(ElevatedButton), findsNothing);
    expect(find.byType(TextButton), findsNothing);
    expect(find.byType(OutlinedButton), findsNothing);
    expect(find.byType(FloatingActionButton), findsNothing);
    expect(find.text('No pending approvals'), findsNothing);
    expect(find.text('Approved'), findsNothing);
    expect(find.text('Waiting to sync'), findsNothing);
    expect(tester.takeException(), isNull);
  });
}
