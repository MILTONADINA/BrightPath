import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * SC-003: a second authorization leaf type cannot be stored. The check is
 * NOT VALID so rows already in organizations are not rewritten.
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
    expect(sql).not.toMatch(/VALIDATE CONSTRAINT/);
  });
});
