// US-60.8 / FR-018 (BP-BLUEPRINT-0747-AC-001): "Offline drafts are encrypted
// and never replace emergency response".
//
// Given a reporter on a native device in immediate danger with no connection,
// when an encrypted draft is saved and the user logs out, switches, is revoked
// or loses the device, then drafts AND keys are purged, the UI routes manual
// response first, never promises background sync, and "Received" appears only
// after a server acknowledgement.

import 'dart:typed_data';

import 'package:drift/native.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/conduct_draft_custody.dart';
import 'package:brightpath/core/offline/conduct_draft_key_store.dart';
import 'package:brightpath/features/security/conduct_draft_store.dart';
import 'package:brightpath/features/security/conduct_draft_submission.dart';
import 'package:brightpath/features/security/conduct_report_draft_types.dart';
import 'package:brightpath/features/security/screens/conduct_report_form_fields.dart';
import 'package:brightpath/features/security/screens/conduct_report_screen.dart';

import 'conduct_draft_store_fr018_test.dart' show FakeGateway, MemoryKeys;

User _user(String id) => User(
  id: id,
  appMetadata: const {},
  userMetadata: const {},
  aud: 'authenticated',
  createdAt: '2026-11-01T00:00:00Z',
);

AuthState _signedIn(String principal) => AuthState(
  status: AuthStatus.authenticated,
  user: _user(principal),
  tenantId: 'tenant-a',
  tenantTimezone: 'Africa/Nairobi',
  organizationId: 'school-1',
  roles: const ['teacher'],
);

DraftPartition _p(String principal, [String school = 'school-1']) =>
    DraftPartition(
      principalId: principal,
      tenantId: 'tenant-a',
      schoolId: school,
    );

class _FakeAuth extends AuthNotifier {
  _FakeAuth(this._initial);
  final AuthState _initial;

  @override
  AuthState build() => _initial;

  void emit(AuthState next) => state = next;
}

typedef _Purge = Future<void> Function(String? keep);

final _purgeProvider = Provider<_Purge>(
  (ref) =>
      (keep) => purgeConductDraftCustody(ref, keepPrincipalId: keep),
);
final _wipeProvider = Provider<Future<void> Function()>(
  (ref) =>
      () => wipeOfflineDataAndConductDrafts(ref),
);
final _plainWipeProvider = Provider<Future<void> Function()>(
  (ref) =>
      () => wipeOfflineData(ref),
);

const _contact = 'School safety lead 0700 000 000';
const _story = 'Report kept only for teacher-1.';

void main() {
  late AppDatabase db;
  late MemoryKeys keys;

  setUp(() {
    db = AppDatabase(NativeDatabase.memory());
    keys = MemoryKeys();
  });
  tearDown(() => db.close());

  ConductDraftStore store() =>
      ConductDraftStore(dao: db.conductDraftsDao, keys: keys);

  Future<void> seed(DraftPartition p, String id) async {
    // Different partitions are seeded through the DAO directly so the
    // store's one-active-partition reconciliation does not run between them.
    await db
        .into(db.conductDrafts)
        .insert(
          ConductDraftsCompanion.insert(
            partitionKey: p.key,
            draftId: id,
            principalId: p.principalId,
            tenantId: p.tenantId,
            schoolId: p.schoolId,
            intentId: 'intent-$id',
            schemaVersion: 1,
            ciphertext: Uint8List.fromList(List.filled(40, 1)),
            ciphertextBytes: 40,
          ),
        );
    keys.keys[p.key] = Uint8List(conductDraftKeyBytes);
  }

  ProviderContainer container() {
    final c = ProviderContainer(
      overrides: [
        appDatabaseProvider.overrideWithValue(db),
        conductDraftKeyStoreProvider.overrideWithValue(keys),
      ],
    );
    addTearDown(c.dispose);
    return c;
  }

  group('US-60.8 conduct draft custody purge', () {
    test('BP-BLUEPRINT-0747-001 FR-018 US-60.8 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): logout or revocation purges every draft and key', () async {
      await seed(_p('teacher-1'), 'a');
      await seed(_p('teacher-2', 'school-2'), 'b');
      await container().read(_wipeProvider)();
      expect(await db.select(db.conductDrafts).get(), isEmpty);
      expect(keys.keys, isEmpty);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 BP-BLUEPRINT-0748-001 FR-019 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test; FR-019 needs the whole due-process matrix) device loss US-60.8: device custody change purges without a keep principal', () async {
      await seed(_p('teacher-1'), 'a');
      await container().read(_purgeProvider)(null);
      expect(await db.select(db.conductDrafts).get(), isEmpty);
      expect(keys.keys, isEmpty);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 US-60.8 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): user switch keeps only the incoming principal', () async {
      await seed(_p('teacher-1'), 'a');
      await seed(_p('teacher-2'), 'b');
      await container().read(_purgeProvider)('teacher-2');
      final rows = await db.select(db.conductDrafts).get();
      expect(rows.map((r) => r.principalId), ['teacher-2']);
      expect(keys.keys.keys, [_p('teacher-2').key]);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 US-60.8 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): an involuntary wipe of rows also retires the orphan key', () async {
      await store().saveDraft(
        partition: _p('teacher-1'),
        draftId: 'd1',
        intentId: 'i1',
        narrative: encodeConductDraft({'narrative': _story}),
        immediateDanger: true,
      );
      await container().read(_plainWipeProvider)();
      expect(await db.select(db.conductDrafts).get(), isEmpty);
      expect(await store().readDrafts(_p('teacher-1')), isEmpty);
      expect(keys.keys, isEmpty);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 US-60.8 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): purge failure on one side still purges the other', () async {
      await seed(_p('teacher-1'), 'a');
      final c = ProviderContainer(
        overrides: [
          appDatabaseProvider.overrideWith((_) => throw StateError('no db')),
          conductDraftKeyStoreProvider.overrideWithValue(keys),
        ],
      );
      addTearDown(c.dispose);
      await c.read(_purgeProvider)(null);
      expect(keys.keys, isEmpty);
    });
  });

  group('US-60.8 conduct report screen', () {
    Future<_FakeAuth> pump(
      WidgetTester tester, {
      ConductIntakeGateway? gateway,
    }) async {
      tester.view.physicalSize = const Size(1080, 2600);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);
      final fake = _FakeAuth(_signedIn('teacher-1'));
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            authProvider.overrideWith(() => fake),
            appDatabaseProvider.overrideWithValue(db),
            conductDraftKeyStoreProvider.overrideWithValue(keys),
            conductIntakeGatewayProvider.overrideWithValue(gateway),
          ],
          child: const MaterialApp(
            home: ConductReportScreen(emergencyContact: _contact),
          ),
        ),
      );
      await tester.pumpAndSettle();
      return fake;
    }

    Future<void> tap(WidgetTester tester, String key) async {
      await tester.ensureVisible(find.byKey(Key(key)));
      await tester.tap(find.byKey(Key(key)));
      await tester.runAsync(() => Future<void>.delayed(Duration.zero));
      await tester.pumpAndSettle();
    }

    Future<void> saveInDanger(WidgetTester tester) async {
      await tester.enterText(
        find.byKey(const Key('conduct-narrative')),
        _story,
      );
      await tap(tester, 'conduct-immediate-danger');
      await tap(tester, 'conduct-save-draft');
    }

    String status(ConductReportStatus s) => ConductDraftStatusLine.textFor(s);

    testWidgets(
      'BP-BLUEPRINT-0747-001 FR-018 US-60.8 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): danger save routes manual help, no sync promise',
      (tester) async {
        await pump(tester);
        final banner = tester.getTopLeft(
          find.byKey(const Key('conduct-emergency-banner')),
        );
        final field = tester.getTopLeft(
          find.byKey(const Key('conduct-narrative')),
        );
        expect(banner.dy, lessThan(field.dy));

        await saveInDanger(tester);
        expect(
          find.byKey(const Key('conduct-manual-response')),
          findsOneWidget,
        );
        expect(
          find.text(status(ConductReportStatus.savedOnDevice)),
          findsOneWidget,
        );
        expect(find.textContaining('not sent'), findsWidgets);
        expect(find.textContaining('sync'), findsNothing);
        expect(find.text(status(ConductReportStatus.received)), findsNothing);
        expect(await db.select(db.conductDrafts).get(), hasLength(1));
      },
    );

    testWidgets(
      'BP-BLUEPRINT-0747-001 FR-018 US-60.8 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): Send stays disabled without the intake operation',
      (tester) async {
        await pump(tester);
        await saveInDanger(tester);
        final send = tester.widget<OutlinedButton>(
          find.byKey(const Key('conduct-send')),
        );
        expect(send.onPressed, isNull);
        expect(find.textContaining('not switched on yet'), findsOneWidget);
        expect(find.text(status(ConductReportStatus.received)), findsNothing);
      },
    );

    testWidgets(
      'BP-BLUEPRINT-0747-001 FR-018 US-60.8 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): Received appears only after an acknowledgement',
      (tester) async {
        final failing = FakeGateway(fail: true);
        await pump(tester, gateway: failing);
        await saveInDanger(tester);
        await tap(tester, 'conduct-send');
        expect(find.text(status(ConductReportStatus.notSent)), findsOneWidget);
        expect(find.text(status(ConductReportStatus.received)), findsNothing);
        expect(await db.select(db.conductDrafts).get(), hasLength(1));
      },
    );

    testWidgets(
      'BP-BLUEPRINT-0747-001 FR-018 US-60.8 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): an acknowledged send shows Received and clears it',
      (tester) async {
        final gw = FakeGateway();
        await pump(tester, gateway: gw);
        await saveInDanger(tester);
        await tap(tester, 'conduct-send');
        expect(find.text(status(ConductReportStatus.received)), findsOneWidget);
        expect(gw.sentIntents, hasLength(1));
        expect(await db.select(db.conductDrafts).get(), isEmpty);
      },
    );

    testWidgets(
      'BP-BLUEPRINT-0747-001 FR-018 US-60.8 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): user switch and logout leave nothing behind',
      (tester) async {
        final fake = await pump(tester);
        await saveInDanger(tester);
        expect(await db.select(db.conductDrafts).get(), hasLength(1));

        fake.emit(_signedIn('teacher-2'));
        await tester.runAsync(() => Future<void>.delayed(Duration.zero));
        await tester.pumpAndSettle();
        expect(find.text(_story), findsNothing);
        expect(
          find.text(status(ConductReportStatus.savedOnDevice)),
          findsNothing,
        );
        expect(await db.select(db.conductDrafts).get(), isEmpty);
        expect(keys.keys.keys.where((k) => k.endsWith('/teacher-1')), isEmpty);

        fake.emit(const AuthState().signedOut());
        await tester.pumpAndSettle();
        expect(
          find.textContaining('Saving needs a signed-in school account.'),
          findsOneWidget,
        );
      },
    );
  });
}
