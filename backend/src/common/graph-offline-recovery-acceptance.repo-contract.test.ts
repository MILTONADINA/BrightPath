import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  REQUIREMENT,
  boundTaskIds,
  registerRow,
  rowFrom,
  type TaskCatalogue,
} from './graph-offline-recovery-register.helper';

/**
 * BP-COUNTRY-PROFILE-EVIDENCE-001 repository half: the bundled fixture row and
 * bound task ids must equal what docs/product/PRODUCT_REQUIREMENT_REGISTER.csv
 * and docs/product/PRODUCT_DEVELOPMENT_TASKS.json say today, so removing the
 * row, closing it or unbinding a task fails.
 *
 * The canonical backend receipt mounts only backend/ (INV-VERIFY-010), so this
 * comparison lives here, in a *.repo-contract.test.ts run on the host by gate
 * [84], and every file is read unconditionally: an absent file throws instead
 * of skipping (INV-VERIFY-096).
 */

const REPO_ROOT = join(__dirname, '../../..');
const LIVE_REGISTER = join(
  REPO_ROOT,
  'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
);
const LIVE_TASKS = join(
  REPO_ROOT,
  'docs/product/PRODUCT_DEVELOPMENT_TASKS.json',
);

describe('offline-recovery evidence agrees with the governed repository files', () => {
  it('AC-001 the register row equals the bundled fixture', () => {
    expect(rowFrom(readFileSync(LIVE_REGISTER, 'utf8'))).toEqual(registerRow());
  });

  it('FR-004 the bound graph tasks equal the bundled fixture', () => {
    const fixture = boundTaskIds();
    const catalogue = JSON.parse(
      readFileSync(LIVE_TASKS, 'utf8'),
    ) as TaskCatalogue;
    const index = catalogue.tables.requirements.indexOf(REQUIREMENT);
    expect(index).toBeGreaterThanOrEqual(0);
    const live = catalogue.tasks
      .filter((t) => t.requirement_ids.includes(index))
      .map((t) => t.id)
      .filter((id) => id.endsWith('-BPA-OFFLINE-RECOVERY'))
      .sort();
    expect(live).toEqual([...fixture].sort());
  });
});
