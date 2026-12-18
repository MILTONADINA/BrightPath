// FR-018 (BP-BLUEPRINT-0747-001, BP-BLUEPRINT-0747-AC-001): offline conduct
// drafts live in an encrypted principal/tenant/school partition with bounded
// DURABLE intent; submission and unsynced-data recovery states are truthful.
//
// Covers the durable Drift store: survival across an app restart, ciphertext
// only in SQLite (key in secure storage), intent replay, item and byte quota,
// partition isolation, key/schema loss, and the deny-by-default submission
// path that never reports "Received" without a server acknowledgement.

import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'dart:typed_data';

import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/conduct_draft_key_store.dart';
import 'package:brightpath/features/security/conduct_draft_cipher.dart';
import 'package:brightpath/features/security/conduct_draft_store.dart';
import 'package:brightpath/features/security/conduct_draft_submission.dart';
import 'package:brightpath/features/security/conduct_report_draft_types.dart';

class MemoryKeys implements ConductDraftKeyStore {
  final Map<String, Uint8List> keys = {};

  @override
  Future<Uint8List?> read(String partitionKey) async => keys[partitionKey];

  @override
  Future<void> write(String partitionKey, Uint8List key) async =>
      keys[partitionKey] = key;

  @override
  Future<void> delete(String partitionKey) async => keys.remove(partitionKey);

  @override
  Future<Set<String>> partitionKeys() async => keys.keys.toSet();
}

class FakeGateway implements ConductIntakeGateway {
  FakeGateway({this.fail = false, this.echoIntent = true});

  final bool fail;
  final bool echoIntent;
  final List<String> sentIntents = [];
  final List<Map<String, dynamic>> reports = [];

  @override
  Future<ConductIntakeAck> submitIntake({
    required String intentId,
    required Map<String, dynamic> report,
  }) async {
    sentIntents.add(intentId);
    reports.add(report);
    if (fail) throw const SocketException('offline');
    return ConductIntakeAck(
      intakeId: 'intake-for-$intentId',
      intentId: echoIntent ? intentId : 'other-intent',
    );
  }
}

const mine = DraftPartition(
  principalId: 'teacher-1',
  tenantId: 'tenant-a',
  schoolId: 'school-1',
);
const otherSchool = DraftPartition(
  principalId: 'teacher-1',
  tenantId: 'tenant-a',
  schoolId: 'school-2',
);
const secret = 'Learner was hit behind the library at break.';

String body([String narrative = secret]) =>
    encodeConductDraft({'narrative': narrative});

void main() {
  late AppDatabase db;
  late MemoryKeys keys;

  ConductDraftStore store({int max = 20, int bytes = 20 * 1024, int v = 1}) =>
      ConductDraftStore(
        dao: db.conductDraftsDao,
        keys: keys,
        cipher: ConductDraftCipher(random: Random(7)),
        maxDraftsPerPartition: max,
        maxBytesPerDraft: bytes,
        schemaVersion: v,
      );

  Future<DraftSaveResult> save(
    ConductDraftStore s, {
    DraftPartition partition = mine,
    String id = 'd1',
    String intent = 'i1',
    bool danger = false,
  }) => s.saveDraft(
    partition: partition,
    draftId: id,
    intentId: intent,
    narrative: body(),
    immediateDanger: danger,
  );

  setUp(() {
    db = AppDatabase(NativeDatabase.memory());
    keys = MemoryKeys();
  });

  tearDown(() => db.close());

  group('FR-018 durable conduct draft store', () {
    test('BP-BLUEPRINT-0747-001 FR-018 BP-BLUEPRINT-0748-001 FR-019 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test; FR-019 needs the whole due-process matrix) offline drafting: a saved draft survives an app restart', () async {
      final dir = Directory.systemTemp.createTempSync('conduct-fr018-');
      addTearDown(() => dir.deleteSync(recursive: true));
      final file = File('${dir.path}/brightpath.sqlite');
      final first = AppDatabase(NativeDatabase(file));
      final s1 = ConductDraftStore(dao: first.conductDraftsDao, keys: keys);
      expect((await save(s1)).outcome, DraftSaveOutcome.saved);
      await first.close();

      final second = AppDatabase(NativeDatabase(file));
      addTearDown(second.close);
      final s2 = ConductDraftStore(dao: second.conductDraftsDao, keys: keys);
      final views = await s2.readDrafts(mine);
      expect(views, hasLength(1));
      expect(views.single.recovery, DraftRecovery.available);
      expect(decodeConductDraft(views.single.narrative)?['narrative'], secret);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): SQLite holds ciphertext only; the key is held elsewhere', () async {
      await save(store());
      final rows = await db.select(db.conductDrafts).get();
      expect(rows, hasLength(1));
      expect(
        utf8.decode(rows.single.ciphertext, allowMalformed: true),
        isNot(contains('library')),
      );
      expect(rows.single.ciphertextBytes, rows.single.ciphertext.length);
      final key = keys.keys[mine.key]!;
      expect(key, hasLength(ConductDraftCipher.keyBytes));
      expect(_contains(rows.single.ciphertext, key), isFalse);
      expect(rows.single.intentId, 'i1');
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): the same intent replays instead of storing twice', () async {
      final s = store();
      await save(s);
      final again = await save(s, id: 'd-other');
      expect(again.outcome, DraftSaveOutcome.replayed);
      expect(again.draftId, 'd1');
      expect(await db.select(db.conductDrafts).get(), hasLength(1));
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): item and byte quota are bounded and refuse truthfully', () async {
      final s = store(max: 2);
      await save(s, id: 'a', intent: 'ia');
      await save(s, id: 'b', intent: 'ib');
      final full = await save(s, id: 'c', intent: 'ic');
      expect(full.outcome, DraftSaveOutcome.quotaExceeded);
      expect(full.draftId, isNull);
      expect(await s.readDrafts(mine), hasLength(2));

      final tiny = store(bytes: 16);
      final big = await save(tiny, id: 'z', intent: 'iz');
      expect(big.outcome, DraftSaveOutcome.quotaExceeded);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): another partition never sees, and purges, earlier drafts', () async {
      final s = store();
      await save(s);
      expect(await s.readDrafts(otherSchool), isEmpty);
      expect(await db.select(db.conductDrafts).get(), isEmpty);
      expect(keys.keys.containsKey(mine.key), isFalse);
      expect(await s.readDrafts(mine), isEmpty);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): a lost key or schema change is unreadable, never invented', () async {
      await save(store());
      keys.keys.remove(mine.key);
      final lost = await store().readDrafts(mine);
      expect(lost.single.recovery, DraftRecovery.keyLost);
      expect(lost.single.narrative, isNull);

      await db.delete(db.conductDrafts).go();
      await save(store());
      final changed = await store(v: 2).readDrafts(mine);
      expect(changed.single.recovery, DraftRecovery.schemaChanged);
      expect(changed.single.narrative, isNull);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): immediate danger routes manual response, no sync promise', () async {
      final result = await save(store(), danger: true);
      expect(result.emergencyRoute, EmergencyRoute.manualResponse);
      expect(result.promisesBackgroundSync, isFalse);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): a discarded last draft takes its key with it', () async {
      final s = store();
      await save(s);
      await s.discardDraft(mine, 'd1');
      expect(await s.readDrafts(mine), isEmpty);
      expect(keys.keys, isEmpty);
    });
  });

  group('FR-018 truthful submission', () {
    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): with no intake operation, Send is unavailable and silent', () async {
      final s = store();
      await save(s);
      final submitter = ConductDraftSubmitter(store: s);
      expect(submitter.available, isFalse);
      final r = await submitter.submit(mine, 'd1');
      expect(r.outcome, ConductSubmitOutcome.unavailable);
      expect(r.status, ConductReportStatus.savedOnDevice);
      expect(r.status, isNot(ConductReportStatus.received));
      expect(await s.readDrafts(mine), hasLength(1));
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): a failed send stays "not sent" and keeps the draft', () async {
      final s = store();
      await save(s);
      final gw = FakeGateway(fail: true);
      final r = await ConductDraftSubmitter(
        store: s,
        gateway: gw,
      ).submit(mine, 'd1');
      expect(r.status, ConductReportStatus.notSent);
      expect(await s.readDrafts(mine), hasLength(1));

      final mismatch = await ConductDraftSubmitter(
        store: s,
        gateway: FakeGateway(echoIntent: false),
      ).submit(mine, 'd1');
      expect(mismatch.status, ConductReportStatus.notSent);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): only an acknowledged intake is Received; intent persists', () async {
      final s = store();
      await save(s, danger: true);
      final gw = FakeGateway();
      final r = await ConductDraftSubmitter(
        store: s,
        gateway: gw,
      ).submit(mine, 'd1');
      expect(r.status, ConductReportStatus.received);
      expect(r.intakeId, 'intake-for-i1');
      expect(gw.sentIntents, ['i1']);
      expect(gw.reports.single['narrative'], secret);
      expect(await s.readDrafts(mine), isEmpty);
    });

    test(
      'BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): an unreadable draft is never sent',
      () async {
        final s = store();
        await save(s);
        keys.keys.remove(mine.key);
        final gw = FakeGateway();
        final r = await ConductDraftSubmitter(
          store: s,
          gateway: gw,
        ).submit(mine, 'd1');
        expect(r.outcome, ConductSubmitOutcome.unreadable);
        expect(gw.sentIntents, isEmpty);
      },
    );
  });
}

bool _contains(List<int> haystack, List<int> needle) {
  for (var i = 0; i + needle.length <= haystack.length; i++) {
    var match = true;
    for (var j = 0; j < needle.length && match; j++) {
      match = haystack[i + j] == needle[j];
    }
    if (match) return true;
  }
  return false;
}
