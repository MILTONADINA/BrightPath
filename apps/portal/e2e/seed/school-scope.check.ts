import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  activeEnrollmentSql, classSubjectSql, firstSectionSql, invoiceInSchoolSql, setYearCurrentSql, staffInSchoolSql, studentByAccountSql, studentByAdmissionSql, yearByNameSql,
} from './school-scope.ts';
import { ownOverdueSql } from '../roles/overdue.ts';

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
    assert.match(invoiceInSchoolSql('INV-1', TENANT, ORG), new RegExp(`i\\.${ORG_PRED} and s\\.${ORG_PRED} and i\\.invoice_number = 'INV-1'$`));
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

const SECTION = '5c4d3e2f-1a0b-4c9d-8e7f-6a5b4c3d2e1f';
const SUBJECT = '6d5e4f30-2b1c-4d0e-9f80-7b6c5d4e3f20';
const YEAR = '8f7a6b5c-4d3e-4f2a-9b1c-0d9e8f7a6b5c';

describe('seed lookups use the real unique keys', () => {
  it('class_subjects is found by (class_section_id, subject_id), not by teacher', () => {
    const sql = classSubjectSql(SECTION, SUBJECT, TENANT);
    assert.match(sql, new RegExp(`class_section_id = '${SECTION}' and subject_id = '${SUBJECT}'$`));
    assert.match(sql, /^select teacher_id from class_subjects where tenant_id = /);
    assert.doesNotMatch(sql, /teacher_id = /);
  });
  it('the academic year is read with its is_current flag, and made current only while no other year is', () => {
    assert.match(yearByNameSql(TENANT, 'E2E 2026'), /^select id, is_current::text from academic_years where tenant_id = .* and name = 'E2E 2026'$/);
    const sql = setYearCurrentSql(YEAR, TENANT);
    assert.match(sql, new RegExp(`set is_current = true where id = '${YEAR}' and tenant_id = '${TENANT}' and not exists`));
    assert.match(sql, /o\.is_current and o\.id <> /);
  });
  it('an invoice has ONE definition of its school in the seed lookup and in the overdue expectation', () => {
    assert.match(invoiceInSchoolSql('INV-1', TENANT, ORG), new RegExp(`i\\.${ORG_PRED}`));
    assert.match(ownOverdueSql(TENANT, ORG), new RegExp(`from invoices\\s+where tenant_id = '${TENANT}' and ${ORG_PRED}`));
  });
  it('seed-data.ts uses them', () => {
    const data = readFileSync(new URL('./seed-data.ts', import.meta.url), 'utf8');
    assert.match(data, /classSubjectSql\(/);
    assert.match(data, /yearByNameSql\(/);
    assert.doesNotMatch(data, /from class_subjects where/);
    assert.doesNotMatch(data, /POST \/academic\/enrollment returns 500/);
  });
});
