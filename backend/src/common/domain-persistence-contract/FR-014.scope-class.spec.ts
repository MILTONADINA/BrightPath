// FR-014: every tenant-scoped table carries tenant_id, school/resource rows add
// the ADR-006 leaf organization_id, and a table without tenant_id must belong
// to a declared closed catalogue class with an owner and a reviewed contract.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  isKnownScopeClass,
  parseScopeClassDeclarations,
  type ScopeClassDeclaration,
} from './migration-replay.helper';
import { parsePrismaModels } from './prisma-schema-parser.helper';
import {
  REVIEWED_CLOSED_CATALOGUE_CONTRACTS,
  reviewModelScope,
  reviewSchemaScopes,
} from './scope-class.helper';

const SCHEMA = `
model fixture_school_rows {
  id              String @id @db.Uuid
  tenant_id       String @db.Uuid
  organization_id String @db.Uuid
  @@schema("public")
}
model fixture_unscoped {
  id   String @id @db.Uuid
  name String
  @@schema("public")
}
model fixture_nullable {
  id              String  @id @db.Uuid
  tenant_id       String? @db.Uuid
  organization_id String? @db.Uuid
  @@schema("public")
}
model fixture_declared_school {
  id        String @id @db.Uuid
  tenant_id String @db.Uuid
  @@schema("public")
}
model fixture_catalogue {
  id   String @id @db.Uuid
  code String
  @@schema("public")
}
model fixture_auth_users {
  id String @id @db.Uuid
  @@schema("auth")
}
`;

const models = parsePrismaModels(SCHEMA);
const model = (table: string) => {
  const found = models.find((m) => m.table === table);
  if (!found) throw new Error(table);
  return found;
};
const declare = (
  table: string,
  declaredClass: string,
  owner: string | null = 'platform operations',
): ScopeClassDeclaration => ({ table, declaredClass, owner, file: 'fixture.sql' });
const reasons = (table: string, declaration?: ScopeClassDeclaration, reviewed = REVIEWED_CLOSED_CATALOGUE_CONTRACTS) =>
  reviewModelScope(model(table), declaration, reviewed).map((f) => f.reason);

describe('FR-014 scope classes', () => {
  it('rejects a table without tenant scope and without a closed class', () => {
    expect(reasons('fixture_unscoped')).toEqual(['MISSING_TENANT_WITHOUT_CLOSED_CLASS']);
    expect(reasons('fixture_unscoped', declare('fixture_unscoped', 'TENANT'))).toEqual([
      'MISSING_TENANT_WITHOUT_CLOSED_CLASS',
    ]);
  });

  it('accepts a tenant + leaf school row', () => {
    expect(reasons('fixture_school_rows')).toEqual([]);
    expect(reasons('fixture_school_rows', declare('fixture_school_rows', 'SCHOOL'))).toEqual([]);
  });

  it('rejects nullable tenant and leaf columns: NULL is never a wildcard', () => {
    expect(reasons('fixture_nullable')).toEqual(['NULLABLE_TENANT_ID', 'NULLABLE_LEAF_ORGANIZATION']);
  });

  it('rejects a declared SCHOOL or RESOURCE row without the leaf organization', () => {
    expect(reasons('fixture_declared_school', declare('fixture_declared_school', 'SCHOOL'))).toEqual([
      'SCHOOL_SCOPE_WITHOUT_LEAF_ORGANIZATION',
    ]);
    expect(reasons('fixture_declared_school', declare('fixture_declared_school', 'RESOURCE'))).toEqual([
      'RESOURCE_SCOPE_WITHOUT_LEAF_ORGANIZATION',
    ]);
  });

  it('requires an owner and an independently reviewed contract for a closed class', () => {
    expect(reasons('fixture_catalogue', declare('fixture_catalogue', 'PLATFORM_CATALOGUE', null))).toEqual([
      'CLOSED_CLASS_WITHOUT_OWNER',
    ]);
    expect(reasons('fixture_catalogue', declare('fixture_catalogue', 'PLATFORM_CATALOGUE'))).toEqual([
      'CLOSED_CLASS_CONTRACT_UNREVIEWED',
    ]);
    const reviewed = [
      {
        table: 'fixture_catalogue',
        scopeClass: 'PLATFORM_CATALOGUE' as const,
        contract: 'docs/fixture.md',
        reviewedBy: 'independent reviewer',
        reviewedOn: '2099-01-01',
      },
    ];
    expect(
      reasons('fixture_catalogue', declare('fixture_catalogue', 'PLATFORM_CATALOGUE'), reviewed),
    ).toEqual([]);
    // A review for another class does not transfer.
    expect(
      reasons('fixture_catalogue', declare('fixture_catalogue', 'PROVISIONING'), reviewed),
    ).toEqual(['CLOSED_CLASS_CONTRACT_UNREVIEWED']);
  });

  it('rejects unknown classes and global catalogue rows that carry tenant data', () => {
    expect(reasons('fixture_unscoped', declare('fixture_unscoped', 'GLOBAL_WILDCARD'))).toEqual([
      'UNKNOWN_SCOPE_CLASS',
    ]);
    expect(
      reasons('fixture_school_rows', declare('fixture_school_rows', 'PLATFORM_CATALOGUE')),
    ).toEqual(['CLOSED_CLASS_WITH_TENANT_ID']);
  });

  it('checks only application (public) tables', () => {
    const findings = reviewSchemaScopes(models, new Map());
    expect(findings.map((f) => `${f.subject}|${f.reason}`)).toEqual([
      'fixture_unscoped|MISSING_TENANT_WITHOUT_CLOSED_CLASS',
      'fixture_nullable|NULLABLE_TENANT_ID',
      'fixture_nullable|NULLABLE_LEAF_ORGANIZATION',
      'fixture_catalogue|MISSING_TENANT_WITHOUT_CLOSED_CLASS',
    ]);
    expect(findings.every((f) => f.rule === 'FR-014')).toBe(true);
  });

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
      expect.objectContaining({ declaredClass: 'PROVISIONING', owner: 'platform operations' }),
    );
    expect(declarations.get('tenant_config_versions')?.owner).toBeNull();
    expect([...declarations.values()].every((d) => isKnownScopeClass(d.declaredClass))).toBe(true);
  });

  it('lets a later migration supersede a declaration and ends the block at a bare comment line', () => {
    const declarations = parseScopeClassDeclarations([
      {
        name: '20990102_b.sql',
        text: '-- Scope classes:\n--   fixture_catalogue  CONTROL_PLANE  owner: ops; later\n',
      },
      {
        name: '20990101_a.sql',
        text: '-- Scope classes:\n--   fixture_catalogue  PLATFORM_CATALOGUE  owner: ops\n--\n--   fixture_unscoped  CONTROL_PLANE  owner: ops\n',
      },
    ]);
    expect(declarations.get('fixture_catalogue')?.declaredClass).toBe('CONTROL_PLANE');
    expect(declarations.has('fixture_unscoped')).toBe(false);
  });

  it('starts with no reviewed closed-catalogue contract (deny by default)', () => {
    expect(REVIEWED_CLOSED_CATALOGUE_CONTRACTS).toEqual([]);
  });
});
