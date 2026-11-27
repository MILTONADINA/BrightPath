import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Moved from webhook-secret-migration.FR-011.spec.ts (INV-VERIFY-097): this proof reads
// supabase/migrations, which the canonical backend-only mount does not carry, so it runs
// on the host in gate [84] (jest.repo-contract.config.js), where a missing file throws.
describe('feature 76 migration step 2 plaintext webhook secret relocation (repository contract)', () => {
  it('FR-011 BP-BLUEPRINT-0462-001 migration contract: the SQL migration rejects plaintext secret keys and moves no data itself', () => {
    const migrationsDir = resolve(__dirname, '../../../supabase/migrations');
    const files = readdirSync(migrationsDir).filter((name) =>
      /^\d{14}_76_webhook_secret_contract\.sql$/.test(name),
    );
    expect(files).toHaveLength(1);
    const name = files[0];
    const sql = readFileSync(join(migrationsDir, name), 'utf8');

    // It sorts after every migration that creates a table it constrains, so
    // it can never be replayed before those tables exist. (Later, unrelated
    // migrations are allowed.)
    const ownTimestamp = Number(name.slice(0, 14));
    const constrained = [
      'system_settings',
      'tenant_admin_settings',
      'tenant_settings',
    ];
    let creators = 0;
    for (const other of readdirSync(migrationsDir)) {
      const prefix = other.slice(0, 14);
      if (!/^\d{14}$/.test(prefix) || other === name) continue;
      const otherSql = readFileSync(join(migrationsDir, other), 'utf8');
      if (
        constrained.some((t) =>
          new RegExp(
            `CREATE TABLE (IF NOT EXISTS )?(public\\.)?${t}\\b`,
            'i',
          ).test(otherSql),
        )
      ) {
        creators += 1;
        expect(Number(prefix)).toBeLessThan(ownTimestamp);
      }
    }
    expect(creators).toBeGreaterThan(0);

    // Contract only: a trigger that refuses any settings write carrying a
    // `secret` key, on the three JSON settings stores.
    expect(sql).toContain('enforce_webhook_settings_no_plaintext_secret');
    expect(sql).toContain('RAISE EXCEPTION');
    expect(sql).toContain('brightpath_json_has_key');
    for (const trigger of [
      'tenant_admin_settings_no_plaintext_webhook_secret',
      'system_settings_no_plaintext_webhook_secret',
      'tenant_settings_no_plaintext_webhook_secret',
    ]) {
      expect(sql).toContain(`CREATE TRIGGER ${trigger}`);
    }

    // It decrypts nothing and moves nothing: no data statement at all.
    expect(sql).not.toMatch(/\bINSERT\s+INTO\b/i);
    expect(sql).not.toMatch(/\bDELETE\s+FROM\b/i);
    expect(sql).not.toMatch(/^\s*UPDATE\s+public\./im);
    expect(sql).not.toMatch(/\bpgp_sym_decrypt\b/i);
  });
});
