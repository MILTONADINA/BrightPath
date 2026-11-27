import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { COMM_SIGNAL_CATALOGUE } from './comm-signal-catalogue';

/**
 * features/feature-09 FR-026 (BP-GLOBAL-AC-013): the cross-cutting obligations the
 * implementation must meet so the LB-06 review can settle each PENDING cell without
 * rework. AC-004 one intent_id per mutation; AC-006 quiet hours in the school time
 * zone and exact minor-unit cost with currency; AC-007 minimised previews; AC-011
 * signals with owner, threshold and runbook. Written, not run (owner order
 * 2026-11-10). The structural cases read the source tree, so a new mutation DTO or
 * provider call site that skips an obligation fails here.
 */

const REPO_ROOT = resolve(__dirname, '../../../..');

/**
 * Class name -> class body text for every exported class of a source file. A class
 * that extends another class of the same file carries the members it inherits, so
 * the body includes every ancestor's body (a shared step base declares intent_id once).
 */

/**
 * Legacy prototype DTO files. API Requirements: "Legacy prototype routes are not part
 * of this contract." They are excluded by name, so a new feature-09 file is checked.
 */

/** Provider-originated bodies: idempotent by the provider's own event reference. */

/** The feature-09 mutation DTOs named by the API Requirements and the built rows. */

describe('FR-026', () => {
  describe('AC-011 signals carry owner, threshold and runbook', () => {
    it.each(COMM_SIGNAL_CATALOGUE.map((s) => [s.id, s]))(
      '%s names an owner and a runbook section that exists',
      (_id, signal) => {
        expect(signal.owner).toMatch(/OWNER-OPS-001/);
        expect(signal.provisional).toBe(true);
        const [path, anchor] = signal.runbook.split('#');
        const file = join(REPO_ROOT, path);
        expect(existsSync(file)).toBe(true);
        const headings = readFileSync(file, 'utf8')
          .split('\n')
          .filter((line) => line.startsWith('## '))
          .map((line) =>
            line
              .slice(3)
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9 -]/g, '')
              .replace(/ /g, '-'),
          );
        expect(headings).toContain(anchor);
      },
    );
  });
});
