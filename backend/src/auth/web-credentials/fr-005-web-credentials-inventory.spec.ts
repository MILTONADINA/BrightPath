import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildWebCredentialsInventory,
  WEB_CREDENTIALS_INVENTORY,
} from './web-credentials-inventory';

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

  it('reports portal routing and ceremonies separately as NOT_DELIVERED', () => {
    const report = buildWebCredentialsInventory(onDisk);
    const ids = report.joinedMigration.map((row) => row.id);
    expect(ids).toEqual(
      expect.arrayContaining(['portal.api-rewrite', 'portal.bff-client']),
    );
    expect(
      report.joinedMigration.every((r) => r.status === 'NOT_DELIVERED'),
    ).toBe(true);
    // No joined item is ever counted among the additive files.
    expect(report.additiveBff.some((r) => ids.includes(r.id))).toBe(false);
  });

  it('keeps browser and native non-conformances explicit and blocks activation', () => {
    const report = buildWebCredentialsInventory(onDisk);
    expect(report.nonConformances.map((r) => r.id)).toEqual(
      expect.arrayContaining([
        'browser.persisted-supabase-session',
        'browser.direct-provider-auth',
        'native.custody-representation',
      ]),
    );
    expect(
      report.nonConformances.every((r) => r.status === 'OPEN_BLOCKER'),
    ).toBe(true);
    expect(report.activationAllowed).toBe(false);
  });

  it('absence of joined proof never turns into "all BFF absent"', () => {
    const report = buildWebCredentialsInventory(onDisk);
    expect(report.activationAllowed).toBe(false);
    expect(report.additiveBffPresent).toBe(true);
  });

  it('a missing additive file is reported MISSING, not silently dropped', () => {
    const report = buildWebCredentialsInventory(() => false);
    expect(report.additiveBff).toHaveLength(
      WEB_CREDENTIALS_INVENTORY.filter((i) => i.kind === 'ADDITIVE_BFF').length,
    );
    expect(report.additiveBff.every((r) => r.status === 'MISSING')).toBe(true);
    expect(report.additiveBffPresent).toBe(false);
  });

  it('activation needs every joined item delivered and every blocker resolved', () => {
    const joined = WEB_CREDENTIALS_INVENTORY.filter(
      (i) => i.kind === 'JOINED_MIGRATION',
    ).map((i) => i.id);
    const blockers = WEB_CREDENTIALS_INVENTORY.filter(
      (i) => i.kind === 'NON_CONFORMANCE',
    ).map((i) => i.id);
    const partial = buildWebCredentialsInventory(() => true, {
      delivered: new Set(joined),
      resolved: new Set(blockers.slice(1)),
    });
    expect(partial.activationAllowed).toBe(false);
    const full = buildWebCredentialsInventory(() => true, {
      delivered: new Set(joined),
      resolved: new Set(blockers),
    });
    expect(full.activationAllowed).toBe(true);
  });
});
