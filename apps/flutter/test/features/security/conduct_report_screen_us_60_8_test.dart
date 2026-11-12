// US-60.8 / FR-018 (BP-BLUEPRINT-0747-AC-001): "Offline drafts are encrypted
// and never replace emergency response".
//
// The conduct report screen must:
//   - show the "In immediate danger?" emergency prompt first, with no API;
//   - offer a plain-language form with no status/finding/sanction fields;
//   - save drafts only through the encrypted principal/tenant/school vault;
//   - say "Saved on this device - not sent", never "Received" or any sync
//     promise, while the generated mobile API has no conduct intake operation;
//   - route a draft saved in immediate danger to manual/emergency response;
//   - purge drafts and typed text on logout, user switch and revocation; deny
//     saving when the partition is unknown; keep touch targets at >= 48 dp.

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/security/conduct_report_draft.dart';
import 'package:brightpath/features/security/screens/conduct_report_form_fields.dart';
import 'package:brightpath/features/security/screens/conduct_report_screen.dart';

User _user(String id) => User(
      id: id,
      appMetadata: const {},
      userMetadata: const {},
      aud: 'authenticated',
      createdAt: '2026-11-01T00:00:00Z',
    );

AuthState _signedIn(String principal, {String? school = 'school-1'}) =>
    AuthState(
      status: AuthStatus.authenticated,
      user: _user(principal),
      tenantId: 'tenant-a',
      tenantTimezone: 'Africa/Nairobi',
      organizationId: school,
      roles: const ['teacher'],
    );

const _mine = DraftPartition(
  principalId: 'teacher-1',
  tenantId: 'tenant-a',
  schoolId: 'school-1',
);

class _FakeAuth extends AuthNotifier {
  _FakeAuth(this._initial);
  final AuthState _initial;

  @override
  AuthState build() => _initial;

  void emit(AuthState next) => state = next;
}

const _contact = 'School safety lead 0700 000 000';

Future<_FakeAuth> _pump(WidgetTester tester, {AuthState? auth}) async {
  tester.view.physicalSize = const Size(1080, 2600);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  final fake = _FakeAuth(auth ?? _signedIn('teacher-1'));
  await tester.pumpWidget(
    ProviderScope(
      overrides: [authProvider.overrideWith(() => fake)],
      child: const MaterialApp(
        home: ConductReportScreen(emergencyContact: _contact),
      ),
    ),
  );
  return fake;
}

ConductReportDraftVault _vaultOf(WidgetTester tester) =>
    ProviderScope.containerOf(tester.element(find.byType(ConductReportScreen)))
        .read(conductDraftVaultProvider);

Future<void> _tap(WidgetTester tester, String key) async {
  await tester.ensureVisible(find.byKey(Key(key)));
  await tester.tap(find.byKey(Key(key)));
  await tester.pumpAndSettle();
}

final _savedText =
    ConductDraftStatusLine.textFor(ConductReportStatus.savedOnDevice);

void main() {
  group('US-60.8 conduct report draft screen', () {
    testWidgets('US-60.8: the emergency prompt is shown first, without an API',
        (tester) async {
      await _pump(tester);

      final banner = find.byKey(const Key('conduct-emergency-banner'));
      expect(banner, findsOneWidget);
      expect(find.textContaining('In immediate danger?'), findsOneWidget);
      expect(find.textContaining('call $_contact now'), findsOneWidget);
      expect(
        find.textContaining('This app does not send alerts by itself.'),
        findsOneWidget,
      );
      expect(
        tester.getTopLeft(banner).dy,
        lessThan(
          tester.getTopLeft(find.byKey(const Key('conduct-narrative'))).dy,
        ),
      );
      expect(
        find.bySemanticsLabel(RegExp('^In immediate danger\\?')),
        findsOneWidget,
      );
    });

    testWidgets('US-60.8: the form has no status, finding or sanction fields',
        (tester) async {
      await _pump(tester);

      final labels = tester
          .widgetList<TextField>(find.byType(TextField))
          .map((f) => f.decoration?.labelText?.toLowerCase() ?? '')
          .toList();
      expect(labels, hasLength(3));
      for (final banned in ['status', 'finding', 'sanction', 'guilt']) {
        expect(labels.where((l) => l.contains(banned)), isEmpty);
      }
    });

    testWidgets(
        'US-60.8: saving seals the draft in the partition and says not sent',
        (tester) async {
      await _pump(tester);
      await tester.enterText(
        find.byKey(const Key('conduct-narrative')),
        'A learner said they were pushed at the gate.',
      );
      await _tap(tester, 'conduct-save-draft');

      expect(find.text(_savedText), findsOneWidget);
      expect(find.textContaining('Received'), findsNothing);
      expect(
        find.textContaining(RegExp('sync', caseSensitive: false)),
        findsNothing,
      );

      final views = _vaultOf(tester).readDrafts(_mine);
      expect(views.single.recovery, DraftRecovery.available);
      final body = jsonDecode(views.single.narrative!) as Map<String, dynamic>;
      expect(body['narrative'], 'A learner said they were pushed at the gate.');
      expect(body.keys, isNot(contains('status')));
      expect(
        _vaultOf(tester).readDrafts(
          const DraftPartition(
            principalId: 'teacher-1',
            tenantId: 'tenant-a',
            schoolId: 'school-2',
          ),
        ),
        isEmpty,
      );
    });

    testWidgets('US-60.8: a draft saved in immediate danger routes manual help',
        (tester) async {
      await _pump(tester);
      await tester.enterText(
        find.byKey(const Key('conduct-narrative')),
        'Someone is being threatened right now.',
      );
      await _tap(tester, 'conduct-immediate-danger');
      await _tap(tester, 'conduct-save-draft');

      final notice = find.byKey(const Key('conduct-manual-response'));
      expect(notice, findsOneWidget);
      expect(
        tester.widget<Text>(notice).data,
        contains('Saving this draft did not alert anyone.'),
      );
      expect(tester.widget<Text>(notice).data, contains(_contact));
      expect(find.text(_savedText), findsOneWidget);
    });

    testWidgets('US-60.8: an empty narrative is refused and nothing is saved',
        (tester) async {
      await _pump(tester);
      await _tap(tester, 'conduct-save-draft');

      expect(find.text('Please describe what happened.'), findsOneWidget);
      expect(_vaultOf(tester).readDrafts(_mine), isEmpty);
    });

    testWidgets('US-60.8: sending stays disabled with an explanation',
        (tester) async {
      await _pump(tester);

      final send = tester.widget<OutlinedButton>(
        find.byKey(const Key('conduct-send')),
      );
      expect(send.onPressed, isNull);
      expect(find.text('Send - not available in the app yet'), findsOneWidget);
    });

    testWidgets('US-60.8: an unknown school partition denies saving',
        (tester) async {
      await _pump(tester, auth: _signedIn('teacher-1', school: null));

      final save = tester.widget<FilledButton>(
        find.byKey(const Key('conduct-save-draft')),
      );
      expect(save.onPressed, isNull);
      expect(find.textContaining('Nothing was saved.'), findsOneWidget);
    });

    testWidgets('US-60.8: logout and user switch purge saved drafts',
        (tester) async {
      final fake = await _pump(tester);
      await tester.enterText(
        find.byKey(const Key('conduct-narrative')),
        'Report kept only for teacher-1.',
      );
      await _tap(tester, 'conduct-save-draft');
      final firstVault = _vaultOf(tester);
      expect(firstVault.readDrafts(_mine), hasLength(1));

      fake.emit(_signedIn('teacher-2'));
      await tester.pumpAndSettle();
      expect(firstVault.readDrafts(_mine), isEmpty);
      expect(find.text(_savedText), findsNothing);
      expect(find.text('Report kept only for teacher-1.'), findsNothing);

      final secondVault = _vaultOf(tester);
      secondVault.saveDraft(
        partition: const DraftPartition(
          principalId: 'teacher-2',
          tenantId: 'tenant-a',
          schoolId: 'school-1',
        ),
        draftId: 'd2',
        intentId: 'i2',
        narrative: '{}',
        immediateDanger: false,
      );
      fake.emit(const AuthState().signedOut());
      await tester.pumpAndSettle();
      expect(_vaultOf(tester), isNot(same(secondVault)));
      expect(
        secondVault.readDrafts(
          const DraftPartition(
            principalId: 'teacher-2',
            tenantId: 'tenant-a',
            schoolId: 'school-1',
          ),
        ),
        isEmpty,
      );
      expect(
        find.textContaining('Saving needs a signed-in school account.'),
        findsOneWidget,
      );
    });

    testWidgets('US-60.8: tap targets meet the 48 dp guideline',
        (tester) async {
      await _pump(tester);

      expect(
        tester.getSize(find.byKey(const Key('conduct-save-draft'))).height,
        greaterThanOrEqualTo(48),
      );
      expect(
        tester.getSize(find.byKey(const Key('conduct-send'))).height,
        greaterThanOrEqualTo(48),
      );
      await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    });
  });
}
