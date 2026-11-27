import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  checkEvidenceFiles,
  findRepoRoot,
  type EvidenceFile,
} from '../common/country-profiles/evidence-records.cli';

describe('US-11.3 recover a country profile activation safely', () => {
  describe('BP-RELEASE-AC-010: the game-day exercise record', () => {
    const repoRoot = findRepoRoot(__dirname);
    it('the complete example validates and a missing receipt is rejected', () => {
      const relPath =
        'docs/product/country-evidence/examples/profile-recovery-exercise.example.json';
      const bytes = fs.readFileSync(path.join(repoRoot as string, relPath));
      const ok = checkEvidenceFiles([{ relPath, bytes }]);
      expect(ok.failures).toEqual([]);
      expect(ok.infos).toEqual([]);

      const body = JSON.parse(bytes.toString('utf8'));
      body.evidential = true;
      body.status = 'EVIDENCED';
      delete body.non_evidential_notice;
      body.record.phases.KNOWN_GOOD_RECOVERY.receipt_id = '';
      const broken: EvidenceFile = {
        relPath:
          'docs/product/country-evidence/profile-recovery-exercise/gameday.json',
        bytes: Buffer.from(JSON.stringify(body)),
      };
      const result = checkEvidenceFiles([broken]);
      expect(result.failures).toContainEqual({
        relPath: broken.relPath,
        rule: 'PROFILE_RECOVERY_EXERCISE.PHASE_RECEIPT_MISSING:KNOWN_GOOD_RECOVERY',
      });
    });
  });
});
