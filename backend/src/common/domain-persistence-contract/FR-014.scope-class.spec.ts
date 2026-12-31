// FR-014: every tenant-scoped table carries tenant_id, school/resource rows add
// the ADR-006 leaf organization_id, and a table without tenant_id must belong
// to a declared closed catalogue class with an owner and a reviewed contract.
import {
  parseScopeClassDeclarations,
  type ScopeClassDeclaration,
} from './migration-replay.helper';
import { parsePrismaModels } from './prisma-schema-parser.helper';
import {
  REVIEWED_CLOSED_CATALOGUE_CONTRACTS,
  LEAF_SCOPE_LEGACY_ARCHIVE_CONTRACTS,
  LOCALE_SCHEMA_VARIANT_CONTRACTS,
  RELEASE_CONTROL_PENDING_ELEVATION_CONTRACTS,
  SECURITY_CONTENT_VERSION_CONTRACTS,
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
): ScopeClassDeclaration => ({
  table,
  declaredClass,
  owner,
  file: 'fixture.sql',
});
const reasons = (
  table: string,
  declaration?: ScopeClassDeclaration,
  reviewed = REVIEWED_CLOSED_CATALOGUE_CONTRACTS,
) => reviewModelScope(model(table), declaration, reviewed).map((f) => f.reason);

describe('FR-014 scope classes', () => {
  it('rejects a table without tenant scope and without a closed class', () => {
    expect(reasons('fixture_unscoped')).toEqual([
      'MISSING_TENANT_WITHOUT_CLOSED_CLASS',
    ]);
    expect(
      reasons('fixture_unscoped', declare('fixture_unscoped', 'TENANT')),
    ).toEqual(['MISSING_TENANT_WITHOUT_CLOSED_CLASS']);
  });

  it('accepts a tenant + leaf school row', () => {
    expect(reasons('fixture_school_rows')).toEqual([]);
    expect(
      reasons('fixture_school_rows', declare('fixture_school_rows', 'SCHOOL')),
    ).toEqual([]);
  });

  it('rejects nullable tenant and leaf columns: NULL is never a wildcard', () => {
    expect(reasons('fixture_nullable')).toEqual([
      'NULLABLE_TENANT_ID',
      'NULLABLE_LEAF_ORGANIZATION',
    ]);
  });

  it('rejects a declared SCHOOL or RESOURCE row without the leaf organization', () => {
    expect(
      reasons(
        'fixture_declared_school',
        declare('fixture_declared_school', 'SCHOOL'),
      ),
    ).toEqual(['SCHOOL_SCOPE_WITHOUT_LEAF_ORGANIZATION']);
    expect(
      reasons(
        'fixture_declared_school',
        declare('fixture_declared_school', 'RESOURCE'),
      ),
    ).toEqual(['RESOURCE_SCOPE_WITHOUT_LEAF_ORGANIZATION']);
  });

  it('requires an owner and an independently reviewed contract for a closed class', () => {
    expect(
      reasons(
        'fixture_catalogue',
        declare('fixture_catalogue', 'PLATFORM_CATALOGUE', null),
      ),
    ).toEqual(['CLOSED_CLASS_WITHOUT_OWNER']);
    expect(
      reasons(
        'fixture_catalogue',
        declare('fixture_catalogue', 'PLATFORM_CATALOGUE'),
      ),
    ).toEqual(['CLOSED_CLASS_CONTRACT_UNREVIEWED']);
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
      reasons(
        'fixture_catalogue',
        declare('fixture_catalogue', 'PLATFORM_CATALOGUE'),
        reviewed,
      ),
    ).toEqual([]);
    // A review for another class does not transfer.
    expect(
      reasons(
        'fixture_catalogue',
        declare('fixture_catalogue', 'PROVISIONING'),
        reviewed,
      ),
    ).toEqual(['CLOSED_CLASS_CONTRACT_UNREVIEWED']);
  });

  it('rejects unknown classes and global catalogue rows that carry tenant data', () => {
    expect(
      reasons(
        'fixture_unscoped',
        declare('fixture_unscoped', 'GLOBAL_WILDCARD'),
      ),
    ).toEqual(['UNKNOWN_SCOPE_CLASS']);
    expect(
      reasons(
        'fixture_school_rows',
        declare('fixture_school_rows', 'PLATFORM_CATALOGUE'),
      ),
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
    expect(declarations.get('fixture_catalogue')?.declaredClass).toBe(
      'CONTROL_PLANE',
    );
    expect(declarations.has('fixture_unscoped')).toBe(false);
  });

  it('starts with no reviewed closed-catalogue contract (deny by default)', () => {
    expect(REVIEWED_CLOSED_CATALOGUE_CONTRACTS).toEqual([]);
  });

  it('admits only the two CTO-authorized tenant-bound legacy archives as store-only control-plane rows', () => {
    expect(
      LEAF_SCOPE_LEGACY_ARCHIVE_CONTRACTS.map((entry) => entry.table),
    ).toEqual([
      'batch_operations_unscoped_legacy',
      'exam_timetable_slots_unscoped_legacy',
    ]);
    for (const { table } of LEAF_SCOPE_LEGACY_ARCHIVE_CONTRACTS) {
      const [archive] = parsePrismaModels(
        `model ${table} {\n id String @id @db.Uuid\n tenant_id String @db.Uuid\n organization_id String? @db.Uuid\n @@schema("public")\n}`,
      );
      expect(
        reviewModelScope(archive, declare(table, 'CONTROL_PLANE')),
      ).toEqual([]);
      expect(
        reviewModelScope(archive, declare(table, 'SCHOOL')).map(
          (f) => f.reason,
        ),
      ).toEqual(['NULLABLE_LEAF_ORGANIZATION']);
      expect(
        reviewModelScope(archive, declare(table, 'PROVISIONING')).map(
          (f) => f.reason,
        ),
      ).toEqual(['CLOSED_CLASS_CONTRACT_UNREVIEWED']);
    }
    expect(
      reasons('fixture_nullable', declare('fixture_nullable', 'CONTROL_PLANE')),
    ).toEqual(['CLOSED_CLASS_CONTRACT_UNREVIEWED']);
  });

  it('admits the three reviewed schema-variant tables only under the class each was reviewed as', () => {
    const reviewedAs = LOCALE_SCHEMA_VARIANT_CONTRACTS.map(
      (entry) => [entry.table, entry.scopeClass] as const,
    );
    expect(reviewedAs).toEqual([
      ['institution_schema_variant_drafts', 'PLATFORM_CATALOGUE'],
      ['institution_schema_variant_publications', 'PLATFORM_CATALOGUE'],
      ['locale_policy_control_intents', 'CONTROL_PLANE'],
    ]);
    for (const [table, scopeClass] of reviewedAs) {
      const [model] = parsePrismaModels(
        `model ${table} {\n id String @id @db.Uuid\n @@schema("public")\n}`,
      );
      expect(reviewModelScope(model, declare(table, scopeClass))).toEqual([]);
      expect(
        reviewModelScope(model, declare(table, 'PROVISIONING')).map(
          (f) => f.reason,
        ),
      ).toEqual(['CLOSED_CLASS_CONTRACT_UNREVIEWED']);
    }
  });

  it('admits control_plane_pending_elevations as CONTROL_PLANE only through its independently reviewed contract', () => {
    expect(RELEASE_CONTROL_PENDING_ELEVATION_CONTRACTS).toEqual([
      expect.objectContaining({
        table: 'control_plane_pending_elevations',
        scopeClass: 'CONTROL_PLANE',
        contract: expect.stringMatching(
          /^docs\/architecture\/ADR\/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME\.md#/,
        ),
        reviewedBy: expect.stringContaining(
          'docs/evidence/control-plane-pending-elevations-contract-review-20261214.md',
        ),
      }),
    ]);
    const [pending] = parsePrismaModels(
      'model control_plane_pending_elevations {\n session_id String @id @db.Uuid\n user_id String @db.Uuid\n @@schema("public")\n}',
    );
    expect(
      reviewModelScope(
        pending,
        declare('control_plane_pending_elevations', 'CONTROL_PLANE'),
      ),
    ).toEqual([]);
    // The review covers CONTROL_PLANE only: another closed class, or no class, is still refused.
    expect(
      reviewModelScope(
        pending,
        declare('control_plane_pending_elevations', 'PROVISIONING'),
      ).map((f) => f.reason),
    ).toEqual(['CLOSED_CLASS_CONTRACT_UNREVIEWED']);
    expect(reviewModelScope(pending, undefined).map((f) => f.reason)).toEqual([
      'MISSING_TENANT_WITHOUT_CLOSED_CLASS',
    ]);
  });

  it('admits the four security-content version tables as CONTROL_PLANE under the reviewed condition', () => {
    const tables = [
      'security_profile_version_drafts',
      'security_profile_version_publications',
      'redirect_allowlist_version_drafts',
      'redirect_allowlist_version_publications',
    ];
    expect(
      SECURITY_CONTENT_VERSION_CONTRACTS.map((entry) => entry.table),
    ).toEqual(tables);
    for (const entry of SECURITY_CONTENT_VERSION_CONTRACTS) {
      expect(entry.contract).toContain(
        entry.table.startsWith('security_profile') ? 'FR-031' : 'FR-032',
      );
      expect(entry.reviewedOn).toBe('2026-12-23');
      expect(entry.reviewedBy).toContain(
        'independent reviewer agent, not the author',
      );
      expect(entry.reviewedBy).toContain(
        'docs/evidence/review-wave-b-closed-classes-ed5f5cb057.md',
      );
      // The drafts table changed after that review, so it cites the second one.
      expect(
        entry.reviewedBy.includes(
          'docs/evidence/review-wave-b-security-profile-drafts-e940a3cfce.md',
        ),
      ).toBe(entry.table === 'security_profile_version_drafts');
      // The review is conditional: every entry carries the condition itself.
      expect(entry.reviewedBy).toContain(
        'the platform operator check in front of the writers keeps refusing everyone; when a real operator check is added, this table is reviewed again',
      );
      const [row] = parsePrismaModels(
        `model ${entry.table} {\n id String @id @db.Uuid\n @@schema("public")\n}`,
      );
      expect(
        reviewModelScope(row, declare(entry.table, 'CONTROL_PLANE')),
      ).toEqual([]);
      expect(
        reviewModelScope(row, declare(entry.table, 'PROVISIONING')).map(
          (f) => f.reason,
        ),
      ).toEqual(['CLOSED_CLASS_CONTRACT_UNREVIEWED']);
    }
  });
});
