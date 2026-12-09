/**
 * INV-VERIFY-097: the committed amendment digest pin reads the amendment text
 * under docs/, which the canonical backend-only mount does not carry, so this
 * case runs on the host through jest.repo-contract.config.js (gate [84]) with
 * the same describe title and assertions as its sibling spec case. It is the
 * only case of the acceptance proof that reads outside backend/.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  AMENDMENT_4_PATH,
  AMENDMENT_4_SHA256,
  amendmentReceiptBytes,
} from './release-control-acceptance.helper';

const REPO = resolve(__dirname, '..', '..', '..');

describe('releaseControlAmendmentAccepted (INV-AUTHZ-110)', () => {
  it('pins the SHA-256 of the committed amendment text', () => {
    const bytes = readFileSync(join(REPO, AMENDMENT_4_PATH));
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(
      AMENDMENT_4_SHA256,
    );
    expect(amendmentReceiptBytes().toString()).toContain(
      `sha256: ${AMENDMENT_4_SHA256}\n`,
    );
  });
});
