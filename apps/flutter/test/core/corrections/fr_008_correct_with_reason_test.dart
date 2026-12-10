// FR-008 (BP-UX-STATUS-CORRECTION-001, AC BP-UX-STATUS-CORRECTION-AC-001):
// a committed high-integrity record offers an authorized, reasoned,
// append-only correction; no undo after commit; intent id never re-bound.
import 'package:brightpath/core/corrections/correct_with_reason_sheet.dart';
import 'package:brightpath/core/corrections/correction_draft.dart';
import 'package:brightpath/core/corrections/correction_models.dart';
import 'package:brightpath/core/corrections/correction_submitter.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

const _target = CorrectionTarget(
  aggregate: CorrectionAggregate.attendance,
  recordId: 'rec-1',
  operationId: 'ATTENDANCE_CORRECT',
  committedVersion: 2,
  recordLabel: 'Attendance, Grade 4B, Amina',
  priorValue: 'absent',
  priorValueLabel: 'Absent',
  choices: [
    CorrectionChoice(value: 'present', label: 'Present'),
    CorrectionChoice(value: 'absent', label: 'Absent'),
    CorrectionChoice(value: 'late', label: 'Late'),
  ],
);

class _RecordingSubmitter implements CorrectionSubmitter {
  final List<CorrectionOutcome> answers;
  final requests = <CorrectionRequest>[];
  _RecordingSubmitter(this.answers);

  @override
  Future<CorrectionOutcome> submit(CorrectionRequest request) async {
    requests.add(request);
    return answers.removeAt(0);
  }
}

CorrectionDraft _draft() {
  var n = 0;
  return CorrectionDraft(target: _target, newIntentId: () => 'intent-${++n}');
}

void main() {
  group('CorrectionDraft', () {
    test('reason is mandatory and the value must change', () {
      final d = _draft()..correctedValue = 'absent';
      expect(
        d.errors,
        containsAll([
          CorrectionDraftError.valueUnchanged,
          CorrectionDraftError.reasonRequired,
        ]),
      );
      d
        ..correctedValue = 'present'
        ..reason = '   ';
      expect(d.canSubmit, isFalse);
      d.reason = 'Arrived after roll call';
      expect(d.canSubmit, isTrue);
    });

    test('request carries base version, trimmed reason and intent id', () {
      final d = _draft()
        ..correctedValue = 'late'
        ..reason = '  Bus delay  ';
      final r = d.begin()!;
      expect(r.baseVersion, 2);
      expect(r.reason, 'Bus delay');
      expect(r.intentId, 'intent-1');
      expect(r.operationId, 'ATTENDANCE_CORRECT');
      expect(d.begin(), isNull, reason: 'no double submit in flight');
    });

    test('notSent retry of the same payload reuses the intent id', () {
      final d = _draft()
        ..correctedValue = 'late'
        ..reason = 'Bus delay';
      final first = d.begin()!;
      d.settle(const CorrectionOutcome(CorrectionOutcomeKind.notSent));
      expect(d.begin()!.intentId, first.intentId);
    });

    test('a changed payload or a rejection takes a fresh intent id', () {
      final d = _draft()
        ..correctedValue = 'late'
        ..reason = 'Bus delay';
      final first = d.begin()!;
      d.settle(const CorrectionOutcome(CorrectionOutcomeKind.notSent));
      d.reason = 'Bus delay, confirmed by driver';
      final second = d.begin()!;
      expect(second.intentId, isNot(first.intentId));
      d.settle(const CorrectionOutcome(CorrectionOutcomeKind.rejected));
      expect(d.phase, CorrectionPhase.editing);
      expect(d.begin()!.intentId, isNot(second.intentId));
    });

    test('final outcomes end the sheet: no resubmit', () {
      for (final o in [
        CorrectionOutcome.committed(3),
        CorrectionOutcome.fromCode('OUTCOME_INDETERMINATE'),
        CorrectionOutcome.fromCode('VERSION_CONFLICT'),
        CorrectionOutcome.fromCode('RELEASE.OPERATION.DISABLED'),
        CorrectionOutcome.fromCode('AUTHORITY_REVOKED'),
      ]) {
        final d = _draft()
          ..correctedValue = 'late'
          ..reason = 'r';
        d
          ..begin()
          ..settle(o);
        expect(d.phase, CorrectionPhase.settled);
        expect(d.begin(), isNull);
      }
    });

    test('outcomes are mapped by code; 503 codes stay distinct', () {
      expect(
        CorrectionOutcome.fromCode('PROVIDER_DEGRADED').kind,
        CorrectionOutcomeKind.providerDegraded,
      );
      expect(
        CorrectionOutcome.fromCode('RELEASE_AUTHORITY_UNAVAILABLE').kind,
        CorrectionOutcomeKind.disabled,
      );
    });

    test('an unknown or missing code is indeterminate, never "unchanged"', () {
      for (final code in [null, 'SOMETHING_NEW']) {
        final o = CorrectionOutcome.fromCode(code);
        expect(o.kind, CorrectionOutcomeKind.indeterminate);
        expect(o.isFinal, isTrue);
      }
    });

    test('a target without a published operation is never submittable', () {
      const t = CorrectionTarget(
        aggregate: CorrectionAggregate.grade,
        recordId: 'g',
        operationId: null,
        committedVersion: 1,
        recordLabel: 'Grade',
        priorValue: '40',
        priorValueLabel: '40',
      );
      final d = CorrectionDraft(target: t, newIntentId: () => 'i')
        ..correctedValue = '45'
        ..reason = 'Re-marked';
      expect(d.begin(), isNull);
    });
  });

  group('sheet', () {
    Future<void> open(
      WidgetTester tester,
      CorrectionSubmitter s, {
      bool admitted = true,
    }) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) => Scaffold(
              body: TextButton(
                onPressed: () => showCorrectWithReasonSheet(
                  context: context,
                  target: _target,
                  submitter: s,
                  admitted: admitted,
                  newIntentId: () => 'intent-x',
                ),
                child: const Text('open'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
    }

    testWidgets('not admitted: nothing opens', (tester) async {
      await open(tester, _RecordingSubmitter([]), admitted: false);
      expect(find.text('Correct with reason'), findsNothing);
    });

    testWidgets('shows the prior version and refuses without a reason',
        (tester) async {
      final s = _RecordingSubmitter([CorrectionOutcome.committed(3)]);
      await open(tester, s);
      expect(find.text('Saved version 2: Absent'), findsOneWidget);
      await tester.tap(find.text('Present'));
      await tester.pump();
      await tester.tap(find.text('Submit correction'));
      await tester.pump();
      expect(find.text('Enter a reason for the correction.'), findsOneWidget);
      expect(s.requests, isEmpty);
      final submit = tester
          .getSize(find.widgetWithText(FilledButton, 'Submit correction'));
      expect(submit.height, greaterThanOrEqualTo(48));
    });

    testWidgets('committed: Saved with new version, no undo, no resubmit',
        (tester) async {
      final s = _RecordingSubmitter([CorrectionOutcome.committed(3)]);
      await open(tester, s);
      await tester.tap(find.text('Present'));
      await tester.enterText(find.byType(TextFormField), 'Arrived late');
      await tester.tap(find.text('Submit correction'));
      await tester.pumpAndSettle();
      expect(s.requests.single.intentId, 'intent-x');
      expect(find.textContaining('Saved as version 3'), findsOneWidget);
      expect(find.text('Submit correction'), findsNothing);
      expect(find.textContaining('Undo'), findsNothing);
    });

    testWidgets('indeterminate: says do not send again and offers no submit',
        (tester) async {
      final s = _RecordingSubmitter(
        [CorrectionOutcome.fromCode('OUTCOME_INDETERMINATE')],
      );
      await open(tester, s);
      await tester.tap(find.text('Late'));
      await tester.enterText(find.byType(TextFormField), 'Bus delay');
      await tester.tap(find.text('Submit correction'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Do not send it again'), findsOneWidget);
      expect(find.text('Submit correction'), findsNothing);
      expect(find.textContaining('Saved as'), findsNothing);
    });
  });
}
