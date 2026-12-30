import { governedClassAssignmentsSql } from './subject-assignment.in-force.sql';

/**
 * feature-62 SR-004: what the fragment asks for. Its answers on the migrated
 * database are proven by the message readers' repo-contract tests.
 */
describe('governed class assignments SQL', () => {
  const query = governedClassAssignmentsSql('tenant-a');
  const text = query.sql.replace(/\s+/g, ' ');

  it('binds the one tenant and nothing else, at every table it reads', () => {
    expect(query.values).toEqual(Array(4).fill('tenant-a'));
    for (const alias of ['publication', 'version', 'taught', 'holder']) {
      expect(text).toContain(`${alias}.tenant_id = ?::uuid`);
    }
  });

  it('takes the highest published version in force and drops an ended one', () => {
    for (const clause of [
      'DISTINCT ON (version.organization_id, version.record_key)',
      'version.version_no DESC',
      'publication.published_at <= CURRENT_TIMESTAMP',
      'version.effective_from <= CURRENT_TIMESTAMP',
      'WHERE NOT record.ends',
    ]) {
      expect(text).toContain(clause);
    }
  });

  it('ties the class and the active staff member to the school of the record', () => {
    expect(text).toContain('taught.organization_id = record.organization_id');
    expect(text).toContain('holder.organization_id = record.organization_id');
    expect(text).toContain('holder.deleted_at IS NULL');
  });
});
