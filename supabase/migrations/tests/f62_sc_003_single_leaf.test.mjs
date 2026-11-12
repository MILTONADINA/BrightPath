// Feature 62 SC-003 / FR-004 / FR-007 / FR-006: static source contract of
// 20261110124545_62_institution_model_bindings.sql.
// Written, not run (owner order 2026-11-10).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const sql = await readFile(
  join(here, '..', '20261110124545_62_institution_model_bindings.sql'),
  'utf8',
);
const binding = sql;

test('SC-003 a second leaf type cannot be created; existing rows are not rewritten', () => {
  assert.match(sql, /CREATE TRIGGER enforce_organization_leaf_type\s+BEFORE INSERT OR UPDATE OF type ON public\.organizations/);
  assert.match(sql, /NEW\.type NOT IN \('group', 'school'\)/);
  assert.match(sql, /IF TG_OP = 'UPDATE' AND NEW\.type IS NOT DISTINCT FROM OLD\.type THEN/);
  assert.doesNotMatch(sql, /UPDATE public\.organizations\s+SET/i);
  assert.doesNotMatch(sql, /\bDO \$\$|\bEXECUTE\s+(format\b|')/);
});

test('SC-003 exactly one schools profile per leaf stays enforced', () => {
  assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS schools_organization_id_leaf_key\s+ON public\.schools \(organization_id\)/);
});

test('SC-003 standalone signup creates a type=school leaf and keeps the kind on schools.type', () => {
  const body = sql.slice(sql.indexOf('FUNCTION public.initialize_tenant_for_signup'));
  assert.match(body, /INSERT INTO public\.organizations \(tenant_id, name, type, is_active\)\s+VALUES \(v_tenant_id, p_school_name, 'school', true\)/);
  assert.match(body, /COALESCE\(p_school_type, 'secondary'\), p_country_code, true/);
  assert.match(body, /TO service_role;/);
});

test('FR-007 rule binding is same-scope, all-or-nothing and immutable', () => {
  assert.match(binding, /FOREIGN KEY \(tenant_id, certification_organization_id, certification_rule_version_id\)\s+REFERENCES public\.certification_rule_versions \(tenant_id, organization_id, id\)/);
  assert.match(binding, /competency_assessments_certification_complete_check/);
  assert.match(binding, /certification_outcome IN \('awarded', 'not_awarded'\)/);
  assert.match(binding, /a recorded certification decision is immutable/);
  assert.match(binding, /ALTER TABLE public\.competency_assessments ENABLE ROW LEVEL SECURITY;/);
});

test('FR-006 a unit binds to one exact same-scope vocabulary version or none', () => {
  assert.match(sql, /ADD COLUMN accreditor_vocabulary_organization_id uuid NULL/);
  assert.match(sql, /competency_units_vocabulary_pair_chk/);
  assert.match(sql, /FOREIGN KEY \(tenant_id, accreditor_vocabulary_organization_id, accreditor_vocabulary_version_id\)\s+REFERENCES public\.accreditor_vocabulary_versions \(tenant_id, organization_id, id\)/);
});
