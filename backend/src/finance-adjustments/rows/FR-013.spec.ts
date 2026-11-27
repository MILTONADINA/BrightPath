import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  COLLECTION_ACTIVATION_AVAILABLE,
  FINANCE_DEFAULT_DISABLED_ACTIONS,
  collectionActionPermitted,
  educationAccessAffectedByPaymentState,
} from '../finance-controls.contract';

function guardFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory())
      return name === 'node_modules' ? [] : guardFiles(full);
    return /\.guard\.ts$/.test(name) ? [full] : [];
  });
}

describe('FR-013 debt actions disabled by default; payment state never denies access', () => {
  it('lists every action as default-disabled and offers no activation operation', () => {
    expect(FINANCE_DEFAULT_DISABLED_ACTIONS).toEqual(
      expect.arrayContaining([
        'penalty',
        'restriction',
        'automatic_allocation',
        'collection',
        'write_off',
        'reminder',
        'payment_plan',
      ]),
    );
    expect(COLLECTION_ACTIVATION_AVAILABLE).toBe(false);
  });

  it('even a complete approved policy cannot activate an action today', () => {
    const full = {
      approved: true,
      basis_ref: 'b',
      notice_ref: 'n',
      hardship_ref: 'h',
      dispute_ref: 'd',
      cost_ref: 'c',
    };
    expect(collectionActionPermitted(full)).toBe(false);
    expect(collectionActionPermitted(null)).toBe(false);
  });

  it('a payment state is never an access input', () => {
    for (const s of ['overdue', 'unpaid', 'defaulted', 'paid']) {
      expect(educationAccessAffectedByPaymentState(s)).toBe(false);
    }
  });

  it('no backend guard reads invoice or payment state to deny access', () => {
    const root = path.resolve(__dirname, '../..');
    const offenders = guardFiles(root).filter((f) =>
      /\.(?:invoices|payments|payment_plans)\.(?:findFirst|findMany|count|aggregate)\(/.test(
        readFileSync(f, 'utf8'),
      ),
    );
    expect(offenders.map((f) => path.relative(root, f))).toEqual([]);
  });
});
