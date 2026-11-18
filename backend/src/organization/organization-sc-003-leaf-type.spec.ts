import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * SC-003: a second authorization leaf type cannot be stored. The check is
 * Existing non-group rows are normalized to school (their level is copied to
 * the schools profile first), then the check is validated for every row.
 */
describe('SC-003 organization leaf type constraint', () => {
  const sql = readFileSync(
    join(
      __dirname,
      '../../../supabase/migrations/20261117180000_organization_leaf_type_check.sql',
    ),
    'utf8',
  );

  it('SC-003 rejects any authorization type other than school or group on write', () => {
    expect(sql).toMatch(
      /ADD CONSTRAINT organizations_authorization_type_chk\s+CHECK \(type IN \('school', 'group'\)\) NOT VALID/,
    );
    expect(sql).toMatch(/UPDATE organizations SET type = 'school' WHERE type NOT IN \('school', 'group'\)/);
    expect(sql).toMatch(/UPDATE schools s\s+SET type = o\.type/);
    expect(sql).toMatch(/VALIDATE CONSTRAINT organizations_authorization_type_chk/);
  });
});
