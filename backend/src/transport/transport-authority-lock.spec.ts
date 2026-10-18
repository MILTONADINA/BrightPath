import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { authorityLockSql } from './transport-authorities.helper';

const fixture = readFileSync(
  join(
    __dirname,
    '..',
    '..',
    '..',
    'supabase',
    'migrations',
    'tests',
    'fixtures',
    'bpa_transport_authority_lock.sql',
  ),
  'utf8',
);
const collapse = (text: string) => text.replace(/\s+/g, ' ').trim();
const SCOPE = { tenant_id: 'tenant-1', organization_id: 'org-1' };

describe('authorityLockSql', () => {
  it('with a recipient is exactly the statement the PostgreSQL proof runs', () => {
    const sql = authorityLockSql(SCOPE, 'student-1', 'guardian-1');
    expect(collapse(sql.text)).toBe(collapse(fixture));
    expect(sql.values).toEqual([
      'tenant-1',
      'org-1',
      'student-1',
      'guardian-1',
    ]);
  });

  it('without a recipient locks every authority row of the learner and nothing narrower', () => {
    const sql = authorityLockSql(SCOPE, 'student-1', null);
    expect(collapse(sql.text)).toBe(
      collapse(fixture).replace(' AND recipient_ref = $4', ''),
    );
    expect(sql.text).not.toContain('recipient_ref');
    expect(sql.values).toEqual(['tenant-1', 'org-1', 'student-1']);
  });
});
