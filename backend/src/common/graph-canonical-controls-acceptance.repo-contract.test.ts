import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  GOVERNED,
  extractFeatureSpecApplicability,
  extractProfileMentions,
  extractProductSpecFieldLabels,
  extractRegister,
  snapshot,
  type GovernedSnapshot,
} from './graph-canonical-controls-governed.helper';

/**
 * CANONICAL-CONTROLS (feature 97) repository half: the snapshot carried by
 * graph-canonical-controls-governed.helper.ts must equal what the governed
 * repository files say today — the register row, the FIRST_SCHOOL_PORTAL_V1
 * profile, PRODUCT_SPEC section 1.1 and this feature's applicability table —
 * so neither side can drift alone.
 *
 * The canonical backend receipt mounts only backend/ (INV-VERIFY-010), so this
 * comparison lives here, in a *.repo-contract.test.ts run on the host by gate
 * [84]. Every file is read unconditionally: an absent file throws instead of
 * being skipped, which is what the previous `existsSync` branches did in the
 * mount (INV-VERIFY-097).
 */

const REPO_ROOT = join(__dirname, '../../..');

describe('canonical controls agree with the governed repository files', () => {
  it('BP-PILOT-OUTCOME-001 US-97.1 re-extracts the snapshot from the repository files', () => {
    const live: GovernedSnapshot = {
      ...extractRegister(
        readFileSync(join(REPO_ROOT, GOVERNED.register), 'utf8'),
      ),
      profileMentions: extractProfileMentions(
        readFileSync(join(REPO_ROOT, GOVERNED.profile), 'utf8'),
      ),
      productSpecFieldLabels: extractProductSpecFieldLabels(
        readFileSync(join(REPO_ROOT, GOVERNED.productSpec), 'utf8'),
      ),
      featureSpecApplicability: extractFeatureSpecApplicability(
        readFileSync(join(REPO_ROOT, GOVERNED.featureSpec), 'utf8'),
      ),
    };
    expect(live).toEqual(snapshot);
  });
});
