import 'package:brightpath/core/api/error_envelope_contract.dart';
import 'package:brightpath/core/offline/error_preserves_work.dart';
import 'package:brightpath/features/clinic/screens/clinic_visit_save_service.dart';
import 'package:brightpath/features/clinic/screens/clinic_visit_server_errors.dart';
import 'package:brightpath/features/clinic/screens/clinic_visit_text_field.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

/// FR-008 (staff clinic-visit form): a validation error keeps every entered
/// value and marks the named fields inline with identity-opaque copy; an
/// unknown outcome offers only "check", never "enter it again".
void main() {
  const entered = {
    'student_id': '7c1d2c0e-0000-4000-8000-000000000001',
    'complaint': 'Headache since morning',
    'diagnosis': 'Tension',
    'treatment': '',
    'temperature': '37.4',
    'status': 'treated',
  };

  ClinicVisitSaveResult rejected(ErrorOutcome outcome) => ClinicVisitSaveResult(
    success: false,
    errorMessage: outcome.safeSummary,
    outcome: outcome,
  );

  ErrorOutcome validation(List<String> fields) => decodeErrorResponse(
    status: 400,
    contentType: 'application/json',
    body: {
      'error': {
        'code': 'VALIDATION.FAILED',
        'correlation_id': 'corr-9',
        'envelope_version': 1,
        'client_transition': 'show_field_errors',
        'details': {'fields': fields},
      },
    },
  );

  test('validation marks named fields and keeps every entered value', () {
    final errors = ClinicVisitFormErrors()
      ..applyFailure(
        rejected(validation(['complaint', 'temperature', 'student_id'])),
        entered,
      );
    expect(errors.fieldError('complaint'), 'Check this field');
    expect(errors.fieldError('temperature'), 'Check this field');
    expect(errors.fieldError('diagnosis'), isNull);
    expect(errors.formMessage, contains('Your entries are kept'));
    expect(errors.formMessage, contains('Also check: student'));
    expect(errors.lastWork!.entered, entered);
    for (final value in entered.values.where((v) => v.isNotEmpty)) {
      expect(errors.formMessage, isNot(contains(value)), reason: 'no echo');
    }
  });

  test('unsafe field paths are dropped, never rendered', () {
    final errors = ClinicVisitFormErrors()
      ..applyFailure(rejected(validation(['<script>', 'a' * 200])), entered);
    expect(errors.formMessage, clinicSaveRejectedMessage);
  });

  test('a lost response offers only checking, never re-entry', () {
    final errors = ClinicVisitFormErrors()
      ..applyFailure(
        rejected(
          const ErrorOutcome(
            kind: ErrorOutcomeKind.lostResponse,
            transition: ClientTransition.checkResult,
          ),
        ),
        entered,
      );
    expect(errors.formMessage, clinicCheckingResultMessage);
    expect(actionsForUnknownProviderOutcome(), [
      UnknownOutcomeAction.checkResult,
      UnknownOutcomeAction.contactSupport,
    ]);
  });

  test('pre-auth copy is identical for known and unknown accounts', () {
    final known = PreservedFormWork({'email': 'a@school.test'})
      ..applyFailure(
        const ErrorOutcome(
          kind: ErrorOutcomeKind.registered,
          transition: ClientTransition.signInAgain,
          code: 'AUTH.INVALID_CREDENTIALS',
        ),
        preAuth: true,
      );
    final unknown = PreservedFormWork({'email': 'nobody@school.test'})
      ..applyFailure(
        const ErrorOutcome(
          kind: ErrorOutcomeKind.registered,
          transition: ClientTransition.showFieldErrors,
          code: 'AUTH.USER_NOT_FOUND',
        ),
        preAuth: true,
      );
    expect(known.fieldErrors, unknown.fieldErrors);
    expect(known.entered['email'], 'a@school.test');
  });

  testWidgets('inline field error shows while the typed value is kept', (
    tester,
  ) async {
    final controller = TextEditingController(text: 'Headache since morning');
    addTearDown(controller.dispose);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Column(
            children: [
              const ClinicFormErrorNotice(message: clinicFixFieldsMessage),
              ClinicVisitTextField(
                controller: controller,
                label: 'Complaint',
                errorText: 'Check this field',
                validator: (_) => null,
              ),
            ],
          ),
        ),
      ),
    );
    expect(find.text('Check this field'), findsOneWidget);
    expect(find.text('Headache since morning'), findsOneWidget);
    expect(find.byIcon(Icons.error_outline), findsOneWidget);
  });
}
