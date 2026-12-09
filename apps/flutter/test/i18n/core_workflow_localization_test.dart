import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/attendance/screens/attendance_list_screen.dart';
import 'package:brightpath/features/clinic/screens/student_picker_field.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';
import 'package:brightpath/features/grades/screens/grade_entry_body.dart';
import 'package:brightpath/features/messaging/widgets/message_input.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';
import 'package:brightpath/features/payments/presentation/screens/payment_initiate_screen.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/screens/timetable_screen.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_localizations/flutter_localizations.dart'
    show GlobalWidgetsLocalizations;
import 'package:cupertino_ui/cupertino_ui.dart'
    show GlobalCupertinoLocalizations;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../helpers/fake_auth_notifier.dart';
import '../helpers/fake_secure_storage.dart';

Widget _localizedApp(Locale locale, Widget home, {double textScale = 1}) {
  return MaterialApp(
    locale: locale,
    localizationsDelegates: const [
      AppLocalizations.delegate,
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      GlobalCupertinoLocalizations.delegate,
    ],
    supportedLocales: AppLocalizations.supportedLocales,
    builder: (context, child) => MediaQuery(
      data: MediaQuery.of(context).copyWith(
        textScaler: TextScaler.linear(textScale),
      ),
      child: child!,
    ),
    home: home,
  );
}

Widget _attendance(Locale locale) => ProviderScope(
      overrides: [
        // Signed-in teacher: the localized "Aujourd'hui" header is the TENANT's
        // calendar day (`tenantClockProvider` -> identity timezone), so the
        // screen needs an authenticated identity to build at all.
        authProvider.overrideWith(
          () => FakeAuthNotifier(fakeRoles: const ['teacher']),
        ),
        apiClientProvider.overrideWithValue(
          ApiClient(storage: FakeSecureStorage()),
        ),
        isOnlineProvider.overrideWithValue(true),
        syncStateProvider.overrideWithValue(
          const SyncState(pendingCount: 0, failedCount: 0),
        ),
        attendanceClassesProvider.overrideWith((_) async => []),
      ],
      child: _localizedApp(locale, const AttendanceListScreen()),
    );

Widget _gradeEntry(Locale locale) => _localizedApp(
      locale,
      Scaffold(
        body: GradeEntryBody(
          gradeState: const GradeEntryState(),
          selectedClassId: null,
          controllerFor: (_) => TextEditingController(),
          remarksControllerFor: (_) => TextEditingController(),
          onMarksChanged: (_, __, ___) {},
          onRemarksChanged: (_, __) {},
          onRetry: () {},
        ),
      ),
    );

Widget _timetable(Locale locale) => ProviderScope(
      overrides: [
        // The timetable opens on the tenant's weekday, also from the identity.
        authProvider.overrideWith(
          () => FakeAuthNotifier(fakeRoles: const ['teacher']),
        ),
        timetableFeedProvider.overrideWith(
          (_) async => const TimetableFeed.live([]),
        ),
      ],
      child: _localizedApp(locale, const TimetableScreen()),
    );

Widget _clinicPicker(Locale locale, GlobalKey<FormState> formKey) =>
    _localizedApp(
      locale,
      Scaffold(
        body: Form(
          key: formKey,
          child: Column(
            children: [
              StudentPickerField(
                selected: null,
                onChanged: (_) {},
                search: (_) async => [],
              ),
              FilledButton(
                onPressed: () => formKey.currentState!.validate(),
                child: const Text('validate'),
              ),
            ],
          ),
        ),
      ),
    );

Widget _messageInput(Locale locale, TextEditingController controller) =>
    _localizedApp(
      locale,
      Scaffold(
        body: MessageInput(
          controller: controller,
          isSending: false,
          onSend: () {},
          onAttachmentTap: () {},
        ),
      ),
    );

Invoice _invoice() => Invoice(
      id: 'invoice-1',
      invoiceNumber: 'INV-001',
      studentId: 'student-1',
      totalAmount: 500,
      amountPaid: 0,
      balance: 500,
      status: 'pending',
      dueDate: DateTime(2026, 8, 31),
    );

Widget _payment(Locale locale, {double textScale = 1}) => ProviderScope(
      child: _localizedApp(
        locale,
        PaymentInitiateScreen(invoice: _invoice()),
        textScale: textScale,
      ),
    );

void main() {
  testWidgets('French renders translated content across all core workflows',
      (tester) async {
    await tester.pumpWidget(_attendance(const Locale('fr')));
    await tester.pumpAndSettle();
    expect(find.text('Présence'), findsWidgets);
    expect(find.textContaining('Aujourd’hui —'), findsOneWidget);
    expect(find.text('Attendance'), findsNothing);

    await tester.pumpWidget(_gradeEntry(const Locale('fr')));
    await tester.pump();
    expect(
      find.text('Sélectionnez une classe et une évaluation pour commencer'),
      findsOneWidget,
    );
    expect(find.textContaining('Select a class'), findsNothing);

    await tester.pumpWidget(_timetable(const Locale('fr')));
    await tester.pumpAndSettle();
    expect(find.text('Emploi du temps'), findsOneWidget);
    expect(find.text('Aucun cours programmé'), findsOneWidget);
    expect(find.text('Timetable'), findsNothing);

    final clinicFormKey = GlobalKey<FormState>();
    await tester.pumpWidget(
      _clinicPicker(const Locale('fr'), clinicFormKey),
    );
    await tester.pump();
    expect(find.text('Élève *'), findsOneWidget);
    expect(
      find.text('Rechercher par nom ou numéro d’admission'),
      findsOneWidget,
    );
    await tester.tap(find.text('validate'));
    await tester.pump();
    expect(
      find.text('Recherchez et sélectionnez un élève dans la liste'),
      findsOneWidget,
    );
    expect(find.textContaining('Search and select'), findsNothing);

    final messageController = TextEditingController();
    addTearDown(messageController.dispose);
    await tester.pumpWidget(
      _messageInput(const Locale('fr'), messageController),
    );
    await tester.pump();
    expect(find.text('Écrire un message...'), findsOneWidget);
    expect(find.text('Type a message...'), findsNothing);

    await tester.pumpWidget(_payment(const Locale('fr')));
    await tester.pump();
    expect(find.text('Payer par M-Pesa'), findsOneWidget);
    expect(find.text('Montant à payer'), findsOneWidget);
    expect(find.text('Pay via M-Pesa'), findsNothing);
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Numéro de téléphone M-Pesa'),
      '07123',
    );
    await tester.tap(find.byType(FilledButton).first);
    await tester.pump();
    expect(
      find.text('Saisissez un numéro kényan valide (254XXXXXXXXX)'),
      findsOneWidget,
    );
    expect(find.textContaining('Enter a valid Kenyan'), findsNothing);
  });

  testWidgets('Swahili and Amharic render translated workflow guidance',
      (tester) async {
    final controller = TextEditingController();
    addTearDown(controller.dispose);

    await tester.pumpWidget(_messageInput(const Locale('sw'), controller));
    await tester.pump();
    expect(find.text('Andika ujumbe...'), findsOneWidget);
    expect(find.text('Type a message...'), findsNothing);

    await tester.pumpWidget(_payment(const Locale('sw')));
    await tester.pump();
    expect(find.text('Lipa kwa M-Pesa'), findsOneWidget);
    expect(find.text('Kiasi cha kulipa'), findsOneWidget);

    await tester.pumpWidget(_messageInput(const Locale('am'), controller));
    await tester.pump();
    expect(find.text('መልዕክት ይጻፉ...'), findsOneWidget);
    expect(find.text('Type a message...'), findsNothing);

    await tester.pumpWidget(_payment(const Locale('am')));
    await tester.pump();
    expect(find.text('በM-Pesa ይክፈሉ'), findsOneWidget);
    expect(find.text('የሚከፈል መጠን'), findsOneWidget);
  });

  testWidgets('Arabic core payment stays RTL and scrollable on a small phone',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(320, 480));
    tester.view.viewInsets = const FakeViewPadding(bottom: 240);
    addTearDown(() {
      tester.binding.setSurfaceSize(null);
      tester.view.resetViewInsets();
    });

    await tester.pumpWidget(
      _payment(const Locale('ar'), textScale: 1.3),
    );
    await tester.pump();

    final title = find.text('الدفع عبر M-Pesa');
    expect(title, findsOneWidget);
    expect(Directionality.of(tester.element(title)), TextDirection.rtl);
    expect(find.text('Pay via M-Pesa'), findsNothing);
    expect(tester.takeException(), isNull);

    final payButton = find.byType(FilledButton);
    await tester.scrollUntilVisible(
      payButton,
      120,
      scrollable: find.byType(Scrollable).first,
    );
    expect(payButton.hitTestable(), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('English core workflow copy remains unchanged', (tester) async {
    final controller = TextEditingController();
    addTearDown(controller.dispose);
    await tester.pumpWidget(_messageInput(const Locale('en'), controller));
    await tester.pump();
    expect(find.text('Type a message...'), findsOneWidget);

    await tester.pumpWidget(_payment(const Locale('en')));
    await tester.pump();
    expect(find.text('Pay via M-Pesa'), findsOneWidget);
    expect(find.text('Amount to Pay'), findsOneWidget);
    expect(
      Directionality.of(tester.element(find.text('Pay via M-Pesa'))),
      TextDirection.ltr,
    );
  });
}
