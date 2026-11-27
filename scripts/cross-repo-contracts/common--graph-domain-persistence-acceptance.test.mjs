// Moved from backend/src/common/graph-domain-persistence-acceptance.spec.ts
// (INV-VERIFY-010): the feature-14 migration assertions read supabase/, which the
// canonical backend receipt never mounts. Each test keeps its acceptance id; the
// backend-code halves of the mixed cases stay in the jest spec. Assertions are
// verbatim (TypeScript types stripped).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO } from './repo.mjs';
import { describe, expect, it } from './jest-compat.mjs';

const MIGRATIONS = join(REPO, 'supabase', 'migrations');
const NEW_TABLES = [
  'tenant_provisioning_intents',
  'tenant_lifecycle_transitions',
  'tenant_config_versions',
  'enrolment_exits',
  'membership_end_events',
  'release_labels',
];

function featureMigration() {
  const migrations = readdirSync(MIGRATIONS);
  // INV-VERIFY-002: an empty or renamed migrations tree must fail here, not
  // read as "feature 14 migration missing" only when a name search finds one.
  if (migrations.length < 1) throw new Error(`scanned only ${migrations.length} migrations in ${MIGRATIONS}`);
  const file = migrations.find((name) => /_14_domain_persistence\.sql$/.test(name));
  if (!file) throw new Error('feature 14 migration missing');
  return readFileSync(join(MIGRATIONS, file), 'utf8');
}

describe('graph BPA-DOMAIN-PERSISTENCE D5 acceptance (migration)', () => {
  it('BP-BLUEPRINT-0031-AC-001: every new table denies anon/authenticated directly', () => {
    // Subject-to-RLS path: every new table denies anon/authenticated directly.
    const sql = featureMigration();
    for (const table of NEW_TABLES) {
      expect(sql).toContain(`CREATE POLICY ${table}_deny_direct ON public.${table}`);
    }
  });

  it('BP-BLUEPRINT-0037-AC-001: every new table ships RLS, WITH CHECK, index and restore path', () => {
    const sql = featureMigration();
    for (const table of NEW_TABLES) {
      expect(sql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
      expect(sql).toMatch(new RegExp(`CREATE (UNIQUE )?INDEX IF NOT EXISTS [a-z_]+\\s+ON public\\.${table}|CONSTRAINT [a-z_]+ UNIQUE`));
    }
    expect(sql.match(/WITH CHECK \(false\)/g)?.length).toBe(NEW_TABLES.length);
    expect(sql).toContain('Restore path:');
    expect(sql).not.toMatch(/\bEXECUTE\b\s+format|\bDO\s+\$/);
  });

  it('BP-TENANT-PROVISION-AC-001: one live provisioning aggregate per subject', () => {
    expect(featureMigration()).toContain('uq_tenant_provisioning_live_subject');
  });

  it('BP-TENANT-ARCHIVE-AC-001: the ACTIVE -> ARCHIVED edge is refused', () => {
    expect(featureMigration()).toContain("NOT (from_state = 'ACTIVE' AND to_state = 'ARCHIVED')");
  });

  it('BP-NATIVE-SECURITY-AC-001: release labels require receipts', () => {
    expect(featureMigration()).toContain('release_labels_receipts_required');
  });
});
