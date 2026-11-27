import { readFileSync } from 'fs';
import { join } from 'path';

// Moved from FR-016.legacy-attendance-leaf.spec.ts (INV-VERIFY-097): this proof reads
// supabase/migrations, which the canonical backend-only mount does not carry, so it runs
// on the host in gate [84] (jest.repo-contract.config.js), where a missing file throws.
describe('FR-016 INV-TENANCY-001 INV-AUTHZ-022 legacy attendance tables carry the school leaf', () => {
  it('FR-016 INV-TENANCY-001: the migration adds, backfills and indexes organization_id on attendance, attendance_records and attendance_entries, and Prisma mirrors it', () => {
    const sql = readFileSync(
      join(
        __dirname,
        '../../../supabase/migrations/20261126130000_feature01_fr016_attendance_leaf_scope.sql',
      ),
      'utf8',
    );
    const schema = readFileSync(
      join(__dirname, '../../prisma/schema.prisma'),
      'utf8',
    );
    for (const table of [
      'attendance',
      'attendance_records',
      'attendance_entries',
    ]) {
      expect(sql).toContain(
        `ALTER TABLE public.${table} ADD COLUMN IF NOT EXISTS organization_id uuid;`,
      );
      expect(sql).toContain(`ON public.${table} (tenant_id, organization_id);`);
      expect(sql).toContain(
        `ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`,
      );
      const model = schema.match(new RegExp(`model ${table} \\{[^}]*\\}`))?.[0];
      expect(model).toMatch(/organization_id\s+String\?\s+@db\.Uuid/);
      expect(model).toContain('@@index([tenant_id, organization_id]');
    }
    // Fail closed: every backfill join requires the same tenant on both sides.
    expect(sql.match(/c\.tenant_id = [ra]\.tenant_id/g)).toHaveLength(2);
    expect(sql).toContain('r.tenant_id = e.tenant_id');
  });
});
