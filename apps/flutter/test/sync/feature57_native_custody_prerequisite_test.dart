import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/intent/intent_author.dart';
import 'package:brightpath/core/offline/intent/intent_catalogue.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_refusal.dart';
import 'package:brightpath/core/offline/intent/intent_release_gate.dart';
import 'package:brightpath/core/offline/intent/intent_sealer.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test(
    'FR-008 FR-009 FR-010 FR-011 FR-012 FR-013 FR-014 NOT_PROVEN '
    '(approved production at-rest sealer unavailable; positive durable '
    'intent proofs would require faking more than HTTP and clock)',
    () async {
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      final partition = IntentPartition.require(
        principalId: 'teacher-a',
        tenantId: 'tenant-1',
        schoolId: 'school-1',
      );
      const sealer = RefusingIntentSealer();
      await expectLater(
        sealer.seal(partition, '{}'),
        throwsA(
          isA<IntentSealFailure>().having(
            (error) => error.toString(),
            'production sealing error',
            'IntentSealFailure(no approved at-rest key)',
          ),
        ),
      );
      final store = IntentStore(db, sealer, clock: () => 1000000);
      final author = IntentAuthor(
        store: store,
        gate: IntentReleaseGate.fromApprovedProfile(
          profileVersion: 1,
          admitted: {IntentOperationId.securityRoundUpsert},
        ),
      );
      await expectLater(
        author.author(
          partition: partition,
          operationId: 'security_rounds.upsert',
          recordId: '88888888-8888-4888-8888-888888888888',
          payload: const {'checkpoint': 'Main Gate', 'status': 'clear'},
        ),
        throwsA(
          isA<IntentRefusal>().having(
            (error) => error.reason,
            'refusal before durable save',
            IntentRefusalReason.sealUnavailable,
          ),
        ),
      );
      expect(await db.select(db.offlineIntents).get(), isEmpty);
      final snapshot = await store.load(partition);
      expect(snapshot.intents, isEmpty);
      expect(snapshot.locked, isEmpty);
    },
  );
}
