import { execFileSync } from 'child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { PAYROLL_REGISTER_CELLS } from './payroll-register-cells.generated';
import { payrollRegisterBlockers } from './payroll-register-gate';

const ROOT = resolve(__dirname, '../../../..');
const GENERATOR = resolve(ROOT, 'scripts/generate-payroll-register-cells.mjs');
const REGISTER = resolve(ROOT, 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv');
const COMMITTED = resolve(
  ROOT,
  'backend/src/staff/payroll/payroll-register-cells.generated.ts',
);

function runCheck(registerPath: string, outPath: string = COMMITTED) {
  try {
    execFileSync(
      process.execPath,
      [GENERATOR, '--check', '--register', registerPath, '--out', outPath],
      { stdio: 'pipe' },
    );
    return { status: 0, stderr: '' };
  } catch (error) {
    const failed = error as { status: number; stderr: Buffer };
    return { status: failed.status, stderr: String(failed.stderr) };
  }
}

describe('payroll register cells are generated, never read at runtime (FR-031)', () => {
  it('FR-031: the committed cell module matches the register (--check passes)', () => {
    expect(runCheck(REGISTER)).toEqual({ status: 0, stderr: '' });
  });

  it('FR-031: --check fails when a BP-PAYROLL register cell changes without regeneration', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bp-fr031-'));
    const changed = join(dir, 'PRODUCT_REQUIREMENT_REGISTER.csv');
    const original = readFileSync(REGISTER, 'utf8');
    const lines = original.split('\n');
    const index = lines.findIndex((line) =>
      line.includes('BP-PAYROLL-POLICY-001'),
    );
    expect(index).toBeGreaterThan(0);
    lines[index] = lines[index].replace(',PENDING,', ',APPLIES,');
    writeFileSync(changed, lines.join('\n'));

    const result = runCheck(changed);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('payroll register cells are stale');
  });

  it('FR-031: the gate reads the generated module, so a committed PENDING cell still blocks activation', () => {
    const payroll = PAYROLL_REGISTER_CELLS.filter((row) =>
      row.requirement_id.startsWith('BP-PAYROLL-'),
    );
    expect(payroll.length).toBe(16);
    expect(payrollRegisterBlockers()).toContain(
      'BP-PAYROLL-POLICY-001:BP_GLOBAL_AC_001',
    );
  });
});
