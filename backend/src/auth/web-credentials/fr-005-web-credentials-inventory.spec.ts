import {
  buildWebCredentialsInventory,
  WEB_CREDENTIALS_INVENTORY,
} from './web-credentials-inventory';

// Presence is injected, never read from disk: the inventory's files live under
// apps/, portal/ and supabase/, outside the canonical backend mount
// (INV-VERIFY-096). That the additive BFF files really are on disk is asserted
// by fr-005-web-credentials-inventory.repo-contract.test.ts at gate [84].
const onDisk = () => true;

describe('FR-005 current-state inventory separates additive BFF from the joined migration', () => {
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

describe('BP-BLUEPRINT-0127-001 FR-005 current-state reporting', () => {
  it('BP-BLUEPRINT-0127-001 FR-005: additive BFF files are inventoried apart from the joined migration and non-conformances stay explicit', () => {
    // Injected presence (no disk read): every additive file exists.
    const report = buildWebCredentialsInventory(() => true);
    expect(report.additiveBffPresent).toBe(true);
    expect(report.additiveBff.length).toBeGreaterThan(0);
    expect(report.additiveBff.every((r) => r.status !== 'MISSING')).toBe(true);
    // Presence of additive files never claims the joined migration.
    expect(report.joinedMigration.length).toBeGreaterThan(0);
    expect(
      report.joinedMigration.every((r) => r.status === 'NOT_DELIVERED'),
    ).toBe(true);
    expect(report.nonConformances.map((r) => r.id)).toEqual(
      expect.arrayContaining([
        'browser.persisted-supabase-session',
        'browser.direct-provider-auth',
        'native.custody-representation',
      ]),
    );
    expect(report.activationAllowed).toBe(false);
    // Absence of the files is reported as MISSING, never as all-BFF-absent for present ones.
    const some = buildWebCredentialsInventory(
      (p) =>
        p ===
        WEB_CREDENTIALS_INVENTORY.find((i) => i.kind === 'ADDITIVE_BFF')?.path,
    );
    expect(some.additiveBff.filter((r) => r.status === 'MISSING').length).toBe(
      some.additiveBff.length - 1,
    );
  });

  it('NOT_PROVEN BP-BLUEPRINT-0112-001 FR-002: persisted browser session and direct provider auth stay open release blockers until resolved (browser direct-auth removal undelivered; apps/portal is outside the backend mount)', () => {
    const blockers = WEB_CREDENTIALS_INVENTORY.filter(
      (i) => i.kind === 'NON_CONFORMANCE',
    ).map((i) => i.id);
    expect(blockers).toEqual(
      expect.arrayContaining([
        'browser.persisted-supabase-session',
        'browser.direct-provider-auth',
      ]),
    );
    const joined = WEB_CREDENTIALS_INVENTORY.filter(
      (i) => i.kind === 'JOINED_MIGRATION',
    ).map((i) => i.id);
    const withoutDirectAuth = buildWebCredentialsInventory(() => true, {
      delivered: new Set(joined),
      resolved: new Set(
        blockers.filter((b) => b !== 'browser.direct-provider-auth'),
      ),
    });
    expect(withoutDirectAuth.activationAllowed).toBe(false);
    const all = buildWebCredentialsInventory(() => true, {
      delivered: new Set(joined),
      resolved: new Set(blockers),
    });
    expect(all.activationAllowed).toBe(true);
  });
});
