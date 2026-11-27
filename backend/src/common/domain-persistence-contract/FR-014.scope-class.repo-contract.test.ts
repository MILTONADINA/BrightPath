// FR-014: every tenant-scoped table carries tenant_id, school/resource rows add
// the ADR-006 leaf organization_id, and a table without tenant_id must belong
// to a declared closed catalogue class with an owner and a reviewed contract.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  isKnownScopeClass,
  parseScopeClassDeclarations,
} from './migration-replay.helper';

describe('FR-014 scope classes', () => {
  it('reads the closed-catalogue header of the feature 14 migration', () => {
    const file = '20261110124419_14_domain_persistence.sql';
    const text = readFileSync(
      join(__dirname, '..', '..', '..', '..', 'supabase', 'migrations', file),
      'utf8',
    );
    const declarations = parseScopeClassDeclarations([{ name: file, text }]);
    expect([...declarations.keys()].sort()).toEqual([
      'enrolment_exits',
      'membership_end_events',
      'release_labels',
      'tenant_config_versions',
      'tenant_lifecycle_transitions',
      'tenant_provisioning_intents',
    ]);
    expect(declarations.get('tenant_provisioning_intents')).toEqual(
      expect.objectContaining({
        declaredClass: 'PROVISIONING',
        owner: 'platform operations',
      }),
    );
    expect(declarations.get('tenant_config_versions')?.owner).toBeNull();
    expect(
      [...declarations.values()].every((d) =>
        isKnownScopeClass(d.declaredClass),
      ),
    ).toBe(true);
  });
});
