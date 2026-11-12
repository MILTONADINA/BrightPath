// US-41.4 (AC BP-UX-STATUS-CORRECTION-AC-001), correction half: after the
// undo timer has long expired, an authorized actor still gets "Correct with
// reason" on a committed record; an unauthorized one gets nothing; there is
// never an undo control after commit. (The durable-intent restore half is
// covered by the intent_status tests from FR-007.)
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:brightpath/core/capabilities/capability_projection_source.dart';
import 'package:brightpath/core/capabilities/capability_providers.dart';
import 'package:brightpath/core/corrections/correct_with_reason_button.dart';
import 'package:brightpath/core/corrections/correction_models.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

const _me =
    CapabilityPrincipal(userId: 'u1', tenantId: 't1', organizationId: 's1');

const _target = CorrectionTarget(
  aggregate: CorrectionAggregate.attendance,
  recordId: 'session-9',
  operationId: 'ATTENDANCE_CORRECT',
  committedVersion: 1,
  recordLabel: 'Attendance, Grade 4B, 12 March',
  priorValue: 'absent',
  priorValueLabel: 'Absent',
  choices: [CorrectionChoice(value: 'present', label: 'Present')],
);

class _FixedSource implements CapabilityProjectionSource {
  final Set<String> ids;
  final int fetchedAt;
  const _FixedSource(this.ids, this.fetchedAt);

  @override
  Future<CapabilityProjection> load(CapabilityPrincipal principal) async =>
      CapabilityProjection.fetched(
        releaseState: CapabilityReleaseState.admitted,
        reasonCode: 'admitted',
        admittedOperationIds: ids,
        complete: true,
        principal: principal,
        fetchedAtMs: fetchedAt,
      );
}

Future<void> _pump(WidgetTester tester, Set<String> ids) async {
  // Commit happened at t=0; the projection is fresh at t = 1 hour, far past
  // any five-second undo window.
  const oneHour = 3600000;
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        capabilityPrincipalProvider.overrideWithValue(_me),
        capabilityClockProvider.overrideWithValue(() => oneHour),
        capabilityProjectionSourceProvider
            .overrideWithValue(_FixedSource(ids, oneHour)),
      ],
      child: const MaterialApp(
        home: Scaffold(body: CorrectWithReasonButton(target: _target)),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('authorized actor sees Correct with reason beyond the timer',
      (tester) async {
    final semantics = tester.ensureSemantics();
    addTearDown(semantics.dispose);
    await _pump(tester, {'ATTENDANCE_CORRECT'});
    expect(find.text('Correct with reason'), findsOneWidget);
    expect(find.textContaining('Undo'), findsNothing);
    expect(
      tester.getSize(find.byType(OutlinedButton)).height,
      greaterThanOrEqualTo(48),
    );
    expect(
      find.bySemanticsLabel(
        'Correct with reason: Attendance, Grade 4B, 12 March',
      ),
      findsOneWidget,
    );
    await tester.tap(find.text('Correct with reason'));
    await tester.pumpAndSettle();
    expect(find.text('Saved version 1: Absent'), findsOneWidget);
  });

  testWidgets('without the admitted correction operation it is absent',
      (tester) async {
    await _pump(tester, {'SOMETHING_ELSE', 'admin', 'teacher'});
    expect(find.text('Correct with reason'), findsNothing);
    expect(find.byType(OutlinedButton), findsNothing);
  });
}
