import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * Feature 37 FR-005 (BP-BLUEPRINT-0080-001): the real-role half of the RLS
 * rule. The static review (fr-005-rls-policy-review.spec.ts) proves the
 * shipped migration STATES USING and WITH CHECK; this case proves the shipped
 * SQL actually denies under the roles a client connects as, and still admits
 * the maintenance role the backend uses.
 *
 * PGlite is a real PostgreSQL in-process, so no shared Supabase stack is
 * touched and no lock is needed. Jest cannot load it; the repository's runner
 * executes the statements in a child process (same pattern as the scale specs).
 */
const ROOT = resolve(__dirname, '..', '..', '..');
const RUNNER = join(__dirname, '..', 'queues', 'scale-pglite-runner.mjs');
const MIGRATION = join(
  ROOT,
  'supabase',
  'migrations',
  '20261110124417_37_tenant_isolation.sql',
);

const TENANT = '11111111-1111-4111-8111-111111111111';
const PRINCIPAL = '22222222-2222-4222-8222-222222222222';
const INTENT = '33333333-3333-4333-8333-333333333333';
const OPERATOR = '44444444-4444-4444-8444-444444444444';
const OWNER = '55555555-5555-4555-8555-555555555555';

const BOOTSTRAP = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE service_role NOLOGIN BYPASSRLS;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid NOT NULL,
    tenant_id uuid NOT NULL,
    PRIMARY KEY (id, tenant_id)
  );
  CREATE TABLE public.schools (id uuid PRIMARY KEY);
`;

const GRANT = `
  GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.audit_search_snapshots,
    public.support_elevations,
    public.report_projection_versions
  TO authenticated, service_role;
  GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.tenants,
    public.organizations,
    public.schools
  TO service_role;
`;

const SEED = `
  SET ROLE service_role;
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.audit_search_snapshots (
    tenant_id, scope_kind, organization_id, school_id, principal_id, intent_id,
    request_digest, filter_digest, scope_digest, order_digest, as_of, expires_at, cohort_count
  ) VALUES (
    NULL, 'PLATFORM_CONTROL_PLANE', NULL, NULL, '${PRINCIPAL}', '${INTENT}',
    'a', 'b', 'c', 'd', now(), now() + interval '15 minutes', 0
  );
  INSERT INTO public.support_elevations (
    operator_id, purpose, target_tenant_id, target_scope_kind,
    target_organization_id, expires_at, approved_by
  ) VALUES (
    '${OPERATOR}', 'INCIDENT seed', '${TENANT}', 'TENANT', NULL,
    now() + interval '10 minutes', '${OWNER}'
  );
  INSERT INTO public.report_projection_versions (projection, version, rule_version, effective_from)
  VALUES ('fee-balances', 'v1', 'r1', now());
`;

const CLIENT_INSERT_SNAPSHOT = `
  INSERT INTO public.audit_search_snapshots (
    tenant_id, scope_kind, organization_id, school_id, principal_id, intent_id,
    request_digest, filter_digest, scope_digest, order_digest, as_of, expires_at, cohort_count
  ) VALUES (
    NULL, 'PLATFORM_CONTROL_PLANE', NULL, NULL, '${PRINCIPAL}', '66666666-6666-4666-8666-666666666666',
    'a', 'b', 'c', 'd', now(), now() + interval '15 minutes', 0
  );
`;

const CLIENT_INSERT_ELEVATION = `
  INSERT INTO public.support_elevations (
    operator_id, purpose, target_tenant_id, target_scope_kind,
    target_organization_id, expires_at, approved_by
  ) VALUES (
    '${OPERATOR}', 'INCIDENT client write', '${TENANT}', 'TENANT', NULL,
    now() + interval '10 minutes', '${OWNER}'
  );
`;

const CLIENT_INSERT_PROJECTION = `
  INSERT INTO public.report_projection_versions (projection, version, rule_version, effective_from)
  VALUES ('attendance-summary', 'v1', 'r1', now());
`;

const MAINTENANCE_INSERT_PROJECTION = `
  INSERT INTO public.report_projection_versions (projection, version, rule_version, effective_from)
  VALUES ('attendance-summary', 'v1', 'r1', now()) RETURNING id;
`;

interface Result {
  rows?: Record<string, unknown>[];
  error?: string;
}

interface Step {
  sql: string;
}

function run(steps: Step[]): Result[] {
  const out = execFileSync(process.execPath, [RUNNER], {
    input: JSON.stringify(steps),
    cwd: ROOT,
  });
  return JSON.parse(out.toString()) as Result[];
}

describe('FR-005 RLS under the real roles', () => {
  // The canonical backend-only mount lacks supabase/migrations; skip visibly there.
  const itWhereRepoMounted = existsSync(MIGRATION) ? it : it.skip;
  itWhereRepoMounted(
    'BP-BLUEPRINT-0080-001 denies insert, select, update and delete of every isolation table to the client role while the maintenance role keeps access',
    () => {
      const results = run([
        { sql: BOOTSTRAP },
        { sql: readFileSync(MIGRATION, 'utf8') },
        { sql: GRANT },
        { sql: SEED },
        { sql: 'SET ROLE authenticated' },
        { sql: CLIENT_INSERT_SNAPSHOT },
        { sql: 'SELECT count(*)::int AS n FROM public.audit_search_snapshots' },
        {
          sql: 'UPDATE public.audit_search_snapshots SET cohort_count = 9 RETURNING id',
        },
        { sql: 'DELETE FROM public.audit_search_snapshots RETURNING id' },
        { sql: CLIENT_INSERT_ELEVATION },
        { sql: 'SELECT count(*)::int AS n FROM public.support_elevations' },
        { sql: CLIENT_INSERT_PROJECTION },
        {
          sql: 'SELECT count(*)::int AS n FROM public.report_projection_versions',
        },
        { sql: 'RESET ROLE; SET ROLE service_role' },
        { sql: 'SELECT count(*)::int AS n FROM public.audit_search_snapshots' },
        { sql: MAINTENANCE_INSERT_PROJECTION },
      ]);
      const [
        bootstrap,
        migration,
        grant,
        seed,
        clientRole,
        clientSnapshotInsert,
        clientSnapshotSelect,
        clientSnapshotUpdate,
        clientSnapshotDelete,
        clientElevationInsert,
        clientElevationSelect,
        clientProjectionInsert,
        clientProjectionSelect,
        maintenanceRole,
        maintenanceSnapshotSelect,
        maintenanceProjectionInsert,
      ] = results;

      // The shipped migration applies cleanly over the real catalogue tables.
      expect(bootstrap.error).toBeUndefined();
      expect(migration.error).toBeUndefined();
      expect(grant.error).toBeUndefined();
      expect(seed.error).toBeUndefined();
      expect(clientRole.error).toBeUndefined();
      expect(maintenanceRole.error).toBeUndefined();

      // INSERT is checked by WITH CHECK: the false policy refuses the new row
      // even though the role holds INSERT.
      expect(clientSnapshotInsert.error).toMatch(/row-level security policy/);
      expect(clientElevationInsert.error).toMatch(/row-level security policy/);
      expect(clientProjectionInsert.error).toMatch(/row-level security policy/);

      // USING denies every row for SELECT, UPDATE and DELETE: the seeded
      // service-role rows exist but are invisible and immutable to the client,
      // so neither their content nor their existence is disclosed.
      expect(clientSnapshotSelect.rows).toEqual([{ n: 0 }]);
      expect(clientSnapshotUpdate.rows).toEqual([]);
      expect(clientSnapshotDelete.rows).toEqual([]);
      expect(clientElevationSelect.rows).toEqual([{ n: 0 }]);
      expect(clientProjectionSelect.rows).toEqual([{ n: 0 }]);

      // The maintenance role the backend connects as still reads and writes.
      expect(maintenanceSnapshotSelect.rows).toEqual([{ n: 1 }]);
      expect(maintenanceProjectionInsert.rows).toHaveLength(1);
    },
  );
});
