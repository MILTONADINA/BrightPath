import 'package:brightpath/features/security/widgets/manual_procedure_panel.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

Widget _host(Widget child) => MaterialApp(home: Scaffold(body: child));

void main() {
  testWidgets('FR-008: an outage shows only the manual procedure', (tester) async {
    await tester.pumpWidget(_host(const SecurityManualProcedurePanel(
      connectivity: false,
      backendReachable: true,
    ),),);
    expect(find.text(SecurityManualProcedureCopy.manualProcedure), findsOneWidget);
    for (final widget in tester.widgetList<Text>(find.byType(Text))) {
      expect(containsSecurityCompletionClaim(widget.data ?? ''), isFalse);
    }
  });

  testWidgets('FR-008: a procedure text claiming completion is not shown',
      (tester) async {
    await tester.pumpWidget(_host(const SecurityManualProcedurePanel(
      connectivity: true,
      backendReachable: false,
      approvedProcedure: 'All clear - evacuation complete',
    ),),);
    expect(find.textContaining('All clear'), findsNothing);
  });

  testWidgets('FR-009: states that the app replaces no physical procedure',
      (tester) async {
    await tester.pumpWidget(_host(const SecurityManualProcedurePanel(
      connectivity: true,
      backendReachable: true,
    ),),);
    expect(find.text(SecurityManualProcedureCopy.manualProcedure), findsNothing);
    expect(find.text(SecurityManualProcedureCopy.notAnEmergencyControl),
        findsOneWidget,);
  });

  test('FR-008: the copy gate catches completion claims', () {
    for (final claim in ['All clear', 'Evacuation complete', 'Headcount done']) {
      expect(containsSecurityCompletionClaim(claim), isTrue);
    }
    expect(containsSecurityCompletionClaim(SecurityManualProcedureCopy.manualProcedure), isFalse);
    expect(containsSecurityCompletionClaim(SecurityManualProcedureCopy.notAnEmergencyControl), isFalse);
  });
}
