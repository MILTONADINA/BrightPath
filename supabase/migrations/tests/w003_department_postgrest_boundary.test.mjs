import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const root = join(import.meta.dirname, '..');
const historical = readFileSync(
  join(root, '20260420140000_grant_postgrest_access.sql'),
  'utf8',
);
const migration = readFileSync(
  join(root, '20260817011500_close_department_postgrest_bypass.sql'),
  'utf8',
);
const schema = readFileSync(
  join(import.meta.dirname, '..', '..', '..', 'backend', 'prisma', 'schema.prisma'),
  'utf8',
);

test('regression fixture proves the historical authenticated write grant is non-empty', () => {
  assert.match(
    historical,
    /GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated/i,
  );
});

test('authenticated PostgREST cannot mutate backend-owned public tables', () => {
  assert.match(
    migration,
    /REVOKE INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public FROM authenticated/i,
  );
  assert.match(
    migration,
    /ALTER DEFAULT PRIVILEGES[\s\S]*REVOKE INSERT, UPDATE, DELETE ON TABLES FROM authenticated/i,
  );
  for (const action of ['insert', 'update', 'delete']) {
    assert.match(
      migration,
      new RegExp(
        `DROP POLICY IF EXISTS "departments_${action}_tenant" ON public\\.departments`,
        'i',
      ),
    );
  }
});

test('legitimate tenant-scoped department catalog reads remain available', () => {
  assert.doesNotMatch(
    migration,
    /REVOKE SELECT ON (?:TABLE )?public\.departments\b/i,
  );
  assert.doesNotMatch(migration, /DROP POLICY[^;]*departments_select_tenant/i);
});

test('department dependents cannot be cascade-erased outside the service guard', () => {
  const children = [
    'department_delegations',
    'hod_assignments',
    'staff_departments',
  ];
  assert.ok(children.length > 0);
  for (const child of children) {
    assert.match(
      migration,
      new RegExp(
        `ALTER TABLE public\\.${child}[\\s\\S]*?FOREIGN KEY \\(department_id\\) REFERENCES public\\.departments\\(id\\)[\\s\\S]*?ON DELETE RESTRICT`,
        'i',
      ),
    );
  }

  const departmentRelations = schema.match(
    /\bdepartments\s+departments\??\s+@relation\(fields: \[department_id\][^\n]+/g,
  );
  assert.ok(departmentRelations && departmentRelations.length >= 3);
  assert.equal(
    departmentRelations.filter((relation) =>
      relation.includes('onDelete: Restrict'),
    ).length,
    departmentRelations.length,
  );
});
