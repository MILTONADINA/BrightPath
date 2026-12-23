import { readFileSync } from 'fs';
import { join } from 'path';
import {
  FOREIGN_ROOM,
  NEW_ROOM,
  ROOM,
  databaseSteps,
  runSql,
} from './academic-resource-version-bookings.spec-helper';
import {
  BASE_DDL,
  LINK_DDL,
} from './academic-resource-version-ddl.spec-helper';
import { ACTOR, SCHOOL, TENANT } from './academic-versions-fixture.spec-helper';

jest.setTimeout(120_000);

/**
 * Repository contract (INV-VERIFY-010): the DDL excerpts the FR-038 specs run
 * against are the migrations' own text, and the real facility link migration
 * changes no existing row.
 */
const MIGRATIONS = join(__dirname, '../../../supabase/migrations');

describe('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038: vendored DDL', () => {
  it.each([...BASE_DDL, LINK_DDL].map((block, i) => [i, block.source, block]))(
    'excerpt %i is verbatim from %s',
    (_index, _source, block) => {
      const sql = readFileSync(join(MIGRATIONS, block.source), 'utf8');
      expect(sql).toContain(block.sql);
    },
  );
});

describe('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038: facility link migration', () => {
  const version = (n: number, facility?: string) => `
    INSERT INTO public.academic_resource_versions (id, tenant_id, organization_id,
      resource_key, version_no, name, resource_kind, capacity, effective_from,
      availability, safety_assertions, evidence_provenance, status, published_by,
      intent_id, intent_digest ${facility ? ', facility_id' : ''})
    VALUES ('00000000-0000-4000-8000-00000000000${n}', '${TENANT}', '${SCHOOL}',
      '00000000-0000-4000-8000-00000000010${n}', 1, 'Lab', 'laboratory', 30,
      '2027-01-01', '[]', '[]', 'Survey', 'published', '${ACTOR}',
      '00000000-0000-4000-8000-00000000020${n}', '${'a'.repeat(64)}'
      ${facility ? `, '${facility}'` : ''});`;

  it('adds a nullable, indexed, tenant-scoped link and changes no existing row', () => {
    const before = `SELECT to_jsonb(v) - 'facility_id' AS row, xmin::text AS tx
      FROM public.academic_resource_versions v ORDER BY id`;
    const steps = [
      ...databaseSteps(false),
      { sql: version(1) },
      { sql: before },
      { sql: readFileSync(join(MIGRATIONS, LINK_DDL.source), 'utf8') },
      { sql: before },
      {
        sql: `SELECT data_type, is_nullable FROM information_schema.columns
          WHERE table_name = 'academic_resource_versions' AND column_name = 'facility_id'`,
      },
      {
        sql: `SELECT indexdef FROM pg_indexes
          WHERE tablename = 'academic_resource_versions' AND indexdef LIKE '%facility_id%'`,
      },
      {
        sql: `SELECT relrowsecurity, (SELECT count(*)::int FROM pg_policies
            WHERE tablename = 'academic_resource_versions') AS policies
          FROM pg_class WHERE relname = 'academic_resource_versions'`,
      },
      { sql: version(2, FOREIGN_ROOM) },
      { sql: version(3, ROOM) },
      {
        sql: `UPDATE public.academic_resource_versions SET facility_id = '${NEW_ROOM}'
          WHERE id = '00000000-0000-4000-8000-000000000003'`,
      },
      {
        sql: `UPDATE public.academic_resource_versions SET status = 'superseded'
          WHERE id = '00000000-0000-4000-8000-000000000003'`,
      },
      { sql: `DELETE FROM public.facilities WHERE id = '${ROOM}'` },
    ];
    const out = runSql(steps);
    const [
      old,
      unchanged,
      column,
      index,
      rls,
      foreign,
      own,
      moved,
      retired,
      deleted,
    ] = [-11, -9, -8, -7, -6, -5, -4, -3, -2, -1].map(
      (i) => out[out.length + i],
    );
    expect(column.rows).toEqual([{ data_type: 'uuid', is_nullable: 'YES' }]);
    expect(unchanged.rows).toEqual(old.rows);
    expect(index.rows?.[0]?.indexdef).toContain(
      '(tenant_id, organization_id, facility_id)',
    );
    expect(rls.rows).toEqual([{ relrowsecurity: true, policies: 1 }]);
    expect(foreign.error).toMatch(/foreign key/);
    expect(own.error).toBeUndefined();
    expect(moved.error).toMatch(/academic.version_immutable/);
    expect(retired.error).toBeUndefined();
    expect(deleted.error).toMatch(/foreign key/);
  });
});
