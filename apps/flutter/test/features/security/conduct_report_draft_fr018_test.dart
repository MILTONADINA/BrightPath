import 'dart:math';
import 'dart:typed_data';

import 'package:brightpath/features/security/conduct_draft_cipher.dart';
import 'package:brightpath/features/security/conduct_report_draft.dart';
import 'package:test/test.dart';

const _mine = DraftPartition(
  principalId: 'teacher-1',
  tenantId: 'tenant-a',
  schoolId: 'school-1',
);
const _otherSchool = DraftPartition(
  principalId: 'teacher-1',
  tenantId: 'tenant-a',
  schoolId: 'school-2',
);
const _otherPrincipal = DraftPartition(
  principalId: 'teacher-2',
  tenantId: 'tenant-a',
  schoolId: 'school-1',
);

ConductReportDraftVault _vault() =>
    ConductReportDraftVault(cipher: ConductDraftCipher(random: Random(7)));

void main() {
  group('FR-018 encrypted offline conduct drafts', () {
    test('BP-BLUEPRINT-0747-001 FR-018 BP-BLUEPRINT-0748-001 FR-019 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test; FR-019 needs the whole due-process matrix) offline drafting: a saved draft is stored sealed and opens only for its partition', () {
      final vault = _vault();
      final result = vault.saveDraft(
        partition: _mine,
        draftId: 'd1',
        intentId: 'i1',
        narrative: 'Learner reported a fight at the gate',
        immediateDanger: false,
      );

      expect(result.outcome, DraftSaveOutcome.saved);
      final views = vault.readDrafts(_mine);
      expect(views.single.recovery, DraftRecovery.available);
      expect(views.single.narrative, 'Learner reported a fight at the gate');
      expect(vault.readDrafts(_otherSchool), isEmpty);
      expect(vault.readDrafts(_otherPrincipal), isEmpty);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): sealed bytes do not contain the plaintext narrative', () {
      final cipher = ConductDraftCipher(random: Random(3));
      final key = cipher.newKey();
      final sealed = cipher.seal(
        key: key,
        aad: 'aad',
        plaintext: 'secret-narrative-marker',
      );
      expect(
        String.fromCharCodes(sealed).contains('secret-narrative-marker'),
        isFalse,
      );
      expect(
        cipher.open(key: key, aad: 'other-partition', sealed: sealed),
        isNull,
        reason: 'AAD binds the ciphertext to its partition',
      );
      expect(
        cipher.open(key: cipher.newKey(), aad: 'aad', sealed: sealed),
        isNull,
        reason: 'a different key cannot open the draft',
      );
      final tampered = Uint8List.fromList(sealed)..[sealed.length - 1] ^= 1;
      expect(cipher.open(key: key, aad: 'aad', sealed: tampered), isNull);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): immediate danger routes to manual response and never promises sync', () {
      final vault = _vault();
      final result = vault.saveDraft(
        partition: _mine,
        draftId: 'd1',
        intentId: 'i1',
        narrative: 'Someone has a knife',
        immediateDanger: true,
      );

      expect(result.emergencyRoute, EmergencyRoute.manualResponse);
      expect(result.promisesBackgroundSync, isFalse);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): a replayed intent returns the existing draft, not a second one', () {
      final vault = _vault();
      final first = vault.saveDraft(
        partition: _mine,
        draftId: 'd1',
        intentId: 'i1',
        narrative: 'first',
        immediateDanger: false,
      );
      final replay = vault.saveDraft(
        partition: _mine,
        draftId: 'd2',
        intentId: 'i1',
        narrative: 'first',
        immediateDanger: false,
      );

      expect(replay.outcome, DraftSaveOutcome.replayed);
      expect(replay.draftId, first.draftId);
      expect(vault.readDrafts(_mine), hasLength(1));
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): storage quota is bounded and refuses truthfully', () {
      final vault = ConductReportDraftVault(
        cipher: ConductDraftCipher(random: Random(9)),
        maxDraftsPerPartition: 2,
      );
      for (var i = 0; i < 2; i++) {
        vault.saveDraft(
          partition: _mine,
          draftId: 'd$i',
          intentId: 'i$i',
          narrative: 'n$i',
          immediateDanger: false,
        );
      }
      final refused = vault.saveDraft(
        partition: _mine,
        draftId: 'd9',
        intentId: 'i9',
        narrative: 'n9',
        immediateDanger: false,
      );

      expect(refused.outcome, DraftSaveOutcome.quotaExceeded);
      expect(vault.readDrafts(_mine), hasLength(2));
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): logout or user switch purges only that principal, on every school', () {
      final vault = _vault();
      for (final partition in [_mine, _otherSchool, _otherPrincipal]) {
        vault.saveDraft(
          partition: partition,
          draftId: 'd-${partition.principalId}-${partition.schoolId}',
          intentId: 'i-${partition.principalId}-${partition.schoolId}',
          narrative: 'report',
          immediateDanger: false,
        );
      }

      vault.purgePrincipal('teacher-1');

      expect(vault.readDrafts(_mine), isEmpty);
      expect(vault.readDrafts(_otherSchool), isEmpty);
      expect(vault.readDrafts(_otherPrincipal), hasLength(1));
    });

    test('BP-BLUEPRINT-0747-001 FR-018 BP-BLUEPRINT-0748-001 FR-019 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test; FR-019 needs the whole due-process matrix) device loss: custody change purges everything', () {
      final vault = _vault();
      vault.saveDraft(
        partition: _mine,
        draftId: 'd1',
        intentId: 'i1',
        narrative: 'report',
        immediateDanger: false,
      );

      vault.purgeAll();

      expect(vault.readDrafts(_mine), isEmpty);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): a lost partition key leaves drafts unrecoverable, never shown', () {
      final vault = _vault();
      vault.saveDraft(
        partition: _mine,
        draftId: 'd1',
        intentId: 'i1',
        narrative: 'report',
        immediateDanger: false,
      );

      vault.keyCustodyLost(_mine);

      final views = vault.readDrafts(_mine);
      expect(views.single.recovery, DraftRecovery.keyLost);
      expect(views.single.narrative, isNull);
    });

    test('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge has no native lost-device signal; see conduct_draft_triggers_fr018_test): a schema change keeps drafts listed but unreadable', () {
      final vault = _vault();
      vault.saveDraft(
        partition: _mine,
        draftId: 'd1',
        intentId: 'i1',
        narrative: 'report',
        immediateDanger: false,
      );

      final views = vault.readDrafts(_mine, schemaVersion: 2);

      expect(views.single.recovery, DraftRecovery.schemaChanged);
      expect(views.single.narrative, isNull);
    });
  });
}
