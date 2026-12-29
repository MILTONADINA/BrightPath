// Feature 57, "PROVISIONAL ... native at-rest intent sealing", follow-up rows
// BM-203, BM-204 and BM-205. The store, dispatcher, sealer, custodian and
// cipher are the shipped code; the platform keystore and the server are faked.

import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/local_store_key.dart';
import 'package:brightpath/core/offline/intent/device_key_intent_sealer.dart';
import 'package:brightpath/core/offline/intent/intent_author.dart';
import 'package:brightpath/core/offline/intent/intent_dispatcher.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_refusal.dart';
import 'package:brightpath/core/offline/intent/intent_sealer.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:brightpath/features/security/conduct_draft_cipher.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pointycastle/export.dart';

import '../../../helpers/production_intent_sealer.dart';
import 'intent_test_support.dart';

/// The real adapter, counting how often the store key is read.
final class _CountingSecrets extends AppSecureLocalStoreSecretStore {
  int reads = 0;

  @override
  Future<String?> read(String name) {
    reads++;
    return super.read(name);
  }
}

Future<OperationIntent> _edit(
  IntentStore store,
  String recordId, [
  String status = 'present',
]) =>
    IntentAuthor(store: store, gate: gateAll).author(
      partition: partitionA,
      operationId: 'attendance_records.upsert',
      recordId: recordId,
      payload: attendancePayload(status: status),
    );

const _setSealed =
    'UPDATE offline_intents SET sealed_request = ? WHERE intent_id = ?';

void main() {
  test(
      'BP-OFFLINE-INTENT-001 BM-203: a locked intent holds its record, so a '
      'later edit is not sent ahead of it', () async {
    final db = memoryDb();
    addTearDown(db.close);
    final store = IntentStore(db, await productionIntentSealer());
    final transport = FakeTransport();
    final dispatcher = IntentDispatcher(
      store: store,
      transport: transport,
      gate: gateAll,
      partition: () => partitionA,
    );
    List<Object?> sent() => [
          for (final batch in transport.sentBatches)
            for (final item in batch) item['intent_id'],
        ];

    final earlier = await _edit(store, recordA);
    final row = (await db.select(db.offlineIntents).get()).single;
    await db.customStatement(_setSealed, ['v1.AAAA', earlier.intentId]);
    final later = await _edit(store, recordA, 'absent');
    final other = await _edit(store, recordB);

    final report = await dispatcher.drain();
    expect(report.locked, 1);
    expect(sent(), [other.intentId]);
    expect(
      (await store.states(partitionA, [later.intentId]))[later.intentId],
      IntentState.queued,
    );

    // It opens again: it goes first, and the later edit after it commits.
    await db.customStatement(
      _setSealed,
      [row.sealedRequest, earlier.intentId],
    );
    await dispatcher.drain();
    await dispatcher.drain();
    expect(sent(), [other.intentId, earlier.intentId, later.intentId]);

    // A settled row holds nothing, even when it can no longer be opened.
    await db.customStatement(_setSealed, ['v1.AAAA', earlier.intentId]);
    final next = await _edit(store, recordA, 'late');
    await dispatcher.drain();
    expect(sent().last, next.intentId);
  });

  test(
      'BP-OFFLINE-INTENT-001 BM-204: the seal is bound to principal, tenant and '
      'school, and another account on the same phone cannot open it', () async {
    final sealer = await productionIntentSealer();
    const request = '{"status":"present"}';
    final sealed = await sealer.seal(partitionA, request);
    expect(await sealer.open(partitionA, sealed), request);

    final others = {
      'principal': partitionB,
      'tenant': IntentPartition.require(
        principalId: partitionA.principalId,
        tenantId: 'tenant-2',
        schoolId: partitionA.schoolId,
      ),
      'school': partitionOtherSchool,
    };
    for (final entry in others.entries) {
      await expectLater(
        sealer.open(entry.value, sealed),
        throwsA(isA<IntentSealFailure>()),
        reason: entry.key,
      );
    }

    // The same store key, but a context that leaves one of the three out.
    final storeKey = (await SecureLocalStoreKeyCustodian().read())!;
    String? openWith(List<String> context) {
      final info = jsonEncode(context);
      final key = Uint8List(ConductDraftCipher.keyBytes);
      HKDFKeyDerivator(SHA256Digest())
        ..init(
          HkdfParameters(
            storeKey,
            key.length,
            null,
            Uint8List.fromList(utf8.encode(info)),
          ),
        )
        ..deriveKey(null, 0, key, 0);
      return ConductDraftCipher().open(
        key: key,
        aad: info,
        sealed: base64Decode(sealed.substring('v1.'.length)),
      );
    }

    const version = 'bp-intent-seal-v1';
    final principal = partitionA.principalId;
    final tenant = partitionA.tenantId;
    final school = partitionA.schoolId;
    expect(openWith([version, principal, tenant, school]), request);
    expect(openWith([version, tenant, school]), isNull);
    expect(openWith([version, principal, school]), isNull);
    expect(openWith([version, principal, tenant]), isNull);
  });

  test(
      'BP-OFFLINE-INTENT-001 BM-205: the sealer reads the store key once per '
      'database open', () async {
    await productionIntentSealer();
    final secrets = _CountingSecrets();
    final sealer = DeviceKeyIntentSealer(
      custodian: SecureLocalStoreKeyCustodian(store: secrets),
    );
    final file = tempDbFile();
    addTearDown(() => file.parent.deleteSync(recursive: true));

    var db = fileDb(file);
    final store = IntentStore(db, sealer);
    await _edit(store, recordA);
    await _edit(store, recordB);
    expect((await store.load(partitionA)).intents, hasLength(2));
    // A second store over the same open (startup drain) reads nothing more.
    final second = IntentStore(db, sealer);
    expect((await second.load(partitionA)).intents, hasLength(2));
    expect(secrets.reads, 1);

    await db.close();
    db = fileDb(file);
    addTearDown(() => db.close());
    final reopened = IntentStore(db, sealer);

    // A refused read is not remembered for the rest of the open.
    final custodian = SecureLocalStoreKeyCustodian();
    final kept = (await custodian.read())!;
    await custodian.delete();
    await expectLater(
      _edit(reopened, classA),
      throwsA(isA<IntentRefusal>()),
    );
    await const AppSecureLocalStoreSecretStore()
        .write(localStoreKeyEntryName, base64Encode(kept));
    expect((await reopened.load(partitionA)).intents, hasLength(2));
    expect((await reopened.load(partitionA)).locked, isEmpty);
    expect(secrets.reads, 3);
  });
}
