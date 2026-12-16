// Moved from backend/src/staff/payroll/payroll-register-cells.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { expect, it } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/staff/payroll");
import { execFileSync } from 'child_process';
import { readFileSync, writeFileSync } from 'fs';
import { mkdtempSync } from '../test-temp-root.mjs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
const ROOT = resolve(__dirname, '../../../..');
const GENERATOR = resolve(ROOT, 'scripts/generate-payroll-register-cells.mjs');
const REGISTER = resolve(ROOT, 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv');
const COMMITTED = resolve(ROOT, 'backend/src/staff/payroll/payroll-register-cells.generated.ts');
function runCheck(registerPath, outPath = COMMITTED) {
    try {
        execFileSync(process.execPath, [GENERATOR, '--check', '--register', registerPath, '--out', outPath], { stdio: 'pipe' });
        return { status: 0, stderr: '' };
    }
    catch (error) {
        const failed = error;
        return { status: failed.status, stderr: String(failed.stderr) };
    }
}
it('FR-031: the committed cell module matches the register (--check passes)', () => {
    expect(runCheck(REGISTER)).toEqual({ status: 0, stderr: '' });
});
it('FR-031: --check fails when a BP-PAYROLL register cell changes without regeneration', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bp-fr031-'));
    const changed = join(dir, 'PRODUCT_REQUIREMENT_REGISTER.csv');
    const original = readFileSync(REGISTER, 'utf8');
    const lines = original.split('\n');
    const index = lines.findIndex((line) => line.includes('BP-PAYROLL-POLICY-001'));
    expect(index).toBeGreaterThan(0);
    lines[index] = lines[index].replace(',PENDING,', ',APPLIES,');
    writeFileSync(changed, lines.join('\n'));
    const result = runCheck(changed);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('payroll register cells are stale');
});
