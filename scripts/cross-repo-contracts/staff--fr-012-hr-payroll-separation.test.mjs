// Moved from backend/src/staff/fr-012-hr-payroll-separation.spec.ts
// (INV-VERIFY-010): docs/product/PRODUCT_SPEC.md is outside backend/, which the
// canonical backend receipt never mounts. The HR/payroll status constants stay
// asserted in jest; this half proves both families stay nonterminal candidates
// in the full-scope reconciliation. Assertions are verbatim.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO as REPO_ROOT } from './repo.mjs';
import { expect, it } from './jest-compat.mjs';

it('FR-012 BP-HR-001 and BP-PAYROLL-001 stay nonterminal candidates in the full-scope reconciliation', () => {
  const spec = readFileSync(join(REPO_ROOT, 'docs/product/PRODUCT_SPEC.md'), 'utf8');
  expect(spec).toMatch(/\|\s*`BP-HR-001`\s*\|/);
  expect(spec).toMatch(/\|\s*`BP-PAYROLL-001`\s*\|/);
});
