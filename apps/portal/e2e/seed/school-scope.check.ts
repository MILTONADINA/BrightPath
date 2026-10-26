import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  activeEnrollmentSql, firstSectionSql, invoiceInSchoolSql, staffInSchoolSql, studentByAccountSql, studentByAdmissionSql,
} from './school-scope.ts';

const USER = '3f2b8c1e-9a4d-4e57-8b21-0c6d5a7e9f10';
const TENANT = '7a1c2d3e-4b5f-4a6b-8c7d-9e0f1a2b3c4d';
const ORG = '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const ORG_PRED = `organization_id = '${ORG}'`;

describe('seed existence lookups are bound to the school as well as the tenant', () => {
  it('staff and students carry the organization predicate', () => {
    assert.match(staffInSchoolSql(USER, TENANT, ORG), new RegExp(`tenant_id = '${TENANT}' and ${ORG_PRED} and user_id = '${USER}'$`));
    assert.match(studentByAccountSql(USER, TENANT, ORG), new RegExp(`${ORG_PRED} and profile_id = '${USER}'$`));
    assert.match(studentByAdmissionSql('ADM-1', TENANT, ORG), new RegExp(`${ORG_PRED} and admission_number = 'ADM-1'$`));
  });
  it('enrollments and invoices are scoped through the student\'s school', () => {
    assert.match(activeEnrollmentSql(USER, TENANT, ORG), new RegExp(`s\\.${ORG_PRED} and e\\.student_id = '${USER}' and e\\.deleted_at is null$`));
    assert.match(invoiceInSchoolSql('INV-1', TENANT, ORG), new RegExp(`s\\.${ORG_PRED} and i\\.invoice_number = 'INV-1'$`));
  });
  it('the first section is a deterministic row', () => {
    assert.match(firstSectionSql(USER, TENANT), /order by created_at, id limit 1$/);
  });
  it('rejects a non-UUID id and quotes strings', () => {
    assert.throws(() => staffInSchoolSql("x'", TENANT, ORG), /not a UUID/);
    assert.throws(() => studentByAdmissionSql('a', TENANT, ''), /not a UUID/);
    assert.match(studentByAdmissionSql("O'1", TENANT, ORG), /'O''1'$/);
  });
  it('seed-data.ts has no inline tenant-only lookup of these tables', () => {
    const data = readFileSync(new URL('./seed-data.ts', import.meta.url), 'utf8');
    assert.doesNotMatch(data, /from (staff|students|student_enrollments|class_sections|invoices) where/);
  });
});
