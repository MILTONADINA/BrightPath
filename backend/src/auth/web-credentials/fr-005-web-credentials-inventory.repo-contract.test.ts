import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildWebCredentialsInventory } from './web-credentials-inventory';

const repoRoot = join(__dirname, '..', '..', '..', '..');
const onDisk = (path: string) => existsSync(join(repoRoot, path));

describe('FR-005 current-state inventory separates additive BFF from the joined migration', () => {
  it('lists every additive BFF file as PRESENT on disk', () => {
    const report = buildWebCredentialsInventory(onDisk);
    expect(report.additiveBff.length).toBeGreaterThan(0);
    for (const row of report.additiveBff) {
      expect({ id: row.id, status: row.status }).toEqual({
        id: row.id,
        status: 'PRESENT',
      });
    }
    expect(report.additiveBffPresent).toBe(true);
  });

  it('absence of joined proof never turns into "all BFF absent"', () => {
    const report = buildWebCredentialsInventory(onDisk);
    expect(report.activationAllowed).toBe(false);
    expect(report.additiveBffPresent).toBe(true);
  });
});
