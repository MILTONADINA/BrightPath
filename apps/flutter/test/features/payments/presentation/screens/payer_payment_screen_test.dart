import 'dart:async';
import 'dart:io';

import 'package:brightpath/features/payments/domain/payer_view_model.dart';
import 'package:brightpath/features/payments/presentation/screens/payer_payment_screen.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

class _FakeSource implements PayerIntentSource {
  _FakeSource(this.script);

  final List<FutureOr<PayerIntentRecord> Function()> script;
  int reads = 0;

  @override
  Future<PayerIntentRecord> read(String intentId) async =>
      script[reads++ < script.length ? reads - 1 : script.length - 1]();
}

PayerIntentRecord _record(String state, [String amount = '1500.00']) =>
    PayerIntentRecord(state: state, reservedAmount: amount, currency: 'KES');

PayerIntentRecord _timeout() =>
    throw const PayerTransportException(PayerTransport.timeout);

Widget _app(
  PayerIntentSource source, {
  Locale locale = const Locale('en'),
  Stream<void> sessionChanges = const Stream<void>.empty(),
  ThemeData? theme,
}) =>
    MaterialApp(
      locale: locale,
      theme: theme,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: PayerPaymentScreen(
        source: source,
        intentId: 'intent-1',
        sessionChanges: sessionChanges,
      ),
    );

const _id = 'US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001';
final _forbidden = RegExp(
  r'failed|not completed|settled|paid|overdue|late|risk|score|hardship|restrict|penalt',
  caseSensitive: false,
);

void main() {
  group('$_id exact fee and currency', () {
    testWidgets('$_id shows the exact wire amount with its currency and never rounds it', (tester) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(_app(_FakeSource([() => _record('reserved', '1234.567891')])));
      await tester.pumpAndSettle();
      expect(find.text('KES 1,234.567891'), findsOneWidget);
      expect(find.textContaining('1,234.57'), findsNothing);
      expect(
        find.byWidgetPredicate((w) => w is Semantics && w.properties.label == '1234.567891 K E S'),
        findsOneWidget,
      );
      handle.dispose();
    });

    testWidgets('$_id localises the display while the digits and currency stay exact', (tester) async {
      await tester.pumpWidget(_app(_FakeSource([() => _record('reserved')]), locale: const Locale('fr')));
      await tester.pumpAndSettle();
      final text = tester.widget<Text>(find.textContaining('KES'));
      expect(text.data?.replaceAll(RegExp(r'\s'), ' '), 'KES 1 500,00');
      expect(find.text('En attente du prestataire'), findsOneWidget);
    });

    testWidgets('$_id offers safe non-charging alternatives and no pay or retry-pay action', (tester) async {
      final source = _FakeSource([() => _record('reserved')]);
      await tester.pumpWidget(_app(source));
      await tester.pumpAndSettle();
      expect(find.textContaining('Ask the school office about other ways to pay.'), findsOneWidget);
      expect(find.textContaining('Ask a person at the school office for help.'), findsOneWidget);
      expect(find.byType(OutlinedButton), findsOneWidget);
      expect(find.byType(FilledButton), findsOneWidget);
      expect(find.text('Check again'), findsOneWidget);
      expect(find.text('Finish and clear this screen'), findsOneWidget);
      expect(source.reads, 1);
    });

    testWidgets('$_id shows an amount that is not an exact decimal as unavailable, never a guess', (tester) async {
      await tester.pumpWidget(_app(_FakeSource([() => _record('reserved', '15e2')])));
      await tester.pumpAndSettle();
      expect(find.text('Amount unavailable'), findsOneWidget);
      expect(find.textContaining('KES'), findsNothing);
    });
  });

  group('$_id uncertain outcomes', () {
    testWidgets('$_id a timed-out read says reconciliation pending and never paid or failed', (tester) async {
      await tester.pumpWidget(_app(_FakeSource([_timeout])));
      await tester.pumpAndSettle();
      expect(find.text('Reconciliation pending'), findsOneWidget);
      expect(find.textContaining('Do not pay again'), findsOneWidget);
      expect(find.textContaining(_forbidden), findsNothing);
    });

    testWidgets('$_id a timeout on a later check keeps the exact fee and still says pending', (tester) async {
      await tester.pumpWidget(_app(_FakeSource([() => _record('reserved'), _timeout])));
      await tester.pumpAndSettle();
      expect(find.text('Waiting for the provider'), findsOneWidget);
      await tester.tap(find.text('Check again'));
      await tester.pumpAndSettle();
      expect(find.text('Reconciliation pending'), findsOneWidget);
      expect(find.text('KES 1,500.00'), findsOneWidget);
      expect(find.textContaining(RegExp('failed|not completed', caseSensitive: false)), findsNothing);
    });

    testWidgets('$_id an indeterminate or unproven-settled record reads pending, not settled', (tester) async {
      for (final state in ['indeterminate', 'settled']) {
        await tester.pumpWidget(_app(_FakeSource([() => _record(state)])));
        await tester.pumpAndSettle();
        expect(find.text('Reconciliation pending'), findsOneWidget, reason: state);
        expect(find.text('Settled'), findsNothing);
        await tester.pumpWidget(const SizedBox());
      }
    });

    testWidgets('$_id shows no hardship score, overdue label or prior payment timing', (tester) async {
      await tester.pumpWidget(_app(_FakeSource([() => _record('indeterminate')])));
      await tester.pumpAndSettle();
      expect(find.textContaining(_forbidden), findsNothing);
      expect(find.textContaining(RegExp(r'2026|history|ago')), findsNothing);
    });
  });

  group('$_id shared-device privacy', () {
    testWidgets('$_id keeps nothing on screen after the flow ends', (tester) async {
      var finished = 0;
      final source = _FakeSource([() => _record('reserved')]);
      await tester.pumpWidget(
        MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: PayerPaymentScreen(
            source: source,
            intentId: 'intent-1',
            onFinished: () => finished++,
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Finish and clear this screen'));
      await tester.pumpAndSettle();
      expect(finished, 1);
      expect(find.text('This screen is cleared'), findsOneWidget);
      expect(find.textContaining('KES'), findsNothing);
      expect(find.textContaining('1,500'), findsNothing);
      expect(find.text('Waiting for the provider'), findsNothing);
    });

    testWidgets('$_id clears the detail when the session changes hands and ignores a late read', (tester) async {
      final changes = StreamController<void>.broadcast();
      final late = Completer<PayerIntentRecord>();
      await tester.pumpWidget(_app(_FakeSource([() => late.future]), sessionChanges: changes.stream));
      changes.add(null);
      await tester.pumpAndSettle();
      expect(find.text('This screen is cleared'), findsOneWidget);
      late.complete(_record('reserved'));
      await tester.pumpAndSettle();
      expect(find.textContaining('KES'), findsNothing);
      await changes.close();
    });

    testWidgets('$_id clears the detail before the app is snapshotted by the task switcher', (tester) async {
      await tester.pumpWidget(_app(_FakeSource([() => _record('reserved')])));
      await tester.pumpAndSettle();
      expect(find.text('KES 1,500.00'), findsOneWidget);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      await tester.pumpAndSettle();
      expect(find.textContaining('KES'), findsNothing);
      expect(find.text('This screen is cleared'), findsOneWidget);
    });

    test('$_id the payer files write to no database, preference or secure storage', () {
      final dir = Directory('lib/features/payments');
      final files = [
        'domain/payer_view_model.dart',
        'presentation/screens/payer_payment_screen.dart',
        'presentation/screens/payer_payment_body.dart',
      ];
      final banned = RegExp(r'shared_preferences|drift|secure_storage|dart:io|sqflite|hive|writeAsString');
      for (final name in files) {
        final source = File('${dir.path}/$name').readAsStringSync();
        expect(banned.hasMatch(source), isFalse, reason: name);
      }
    });
  });

  group('$_id accessibility', () {
    testWidgets('$_id has a header, live status, 48 dp targets and passes the contrast and target guidelines', (tester) async {
      final handle = tester.ensureSemantics();
      for (final theme in [ThemeData(useMaterial3: true), ThemeData.dark(useMaterial3: true)]) {
        await tester.pumpWidget(_app(_FakeSource([() => _record('reserved')]), theme: theme));
        await tester.pumpAndSettle();
        expect(tester.getSemantics(find.text('Your payment')).flagsCollection.isHeader, isTrue);
        for (final button in [find.byType(OutlinedButton), find.byType(FilledButton)]) {
          final size = tester.getSize(button);
          expect(size.width, greaterThanOrEqualTo(48));
          expect(size.height, greaterThanOrEqualTo(48));
        }
        await expectLater(tester, meetsGuideline(textContrastGuideline));
        await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
        await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
        await tester.pumpWidget(const SizedBox());
      }
      handle.dispose();
    });
  });
}
