import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  activeEnrollmentSql, assertInvoiceFacts, assertStudentProfile, claimClassSubjectSql, classSubjectSql, firstSectionSql, invoiceFactsSql, invoiceInSchoolSql, setYearCurrentSql, staffInSchoolSql, studentByAccountSql, studentByAdmissionSql, yearByNameSql,
} from './school-scope.ts';
import { parseRows } from './seed-io.ts';
import { ownOverdueSql } from '../roles/overdue.ts';

const USER = '3f2b8c1e-9a4d-4e57-8b21-0c6d5a7e9f10';
const TENANT = '7a1c2d3e-4b5f-4a6b-8c7d-9e0f1a2b3c4d';
const ORG = '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const ORG_PRED = `organization_id = '${ORG}'`;

const SECTION = '5c4d3e2f-1a0b-4c9d-8e7f-6a5b4c3d2e1f';
const YEAR = '8f7a6b5c-4d3e-4f2a-9b1c-0d9e8f7a6b5c';

describe('seed existence lookups are bound to the school as well as the tenant', () => {
  it('staff and students carry the organization predicate', () => {
    assert.match(staffInSchoolSql(USER, TENANT, ORG), new RegExp(`tenant_id = '${TENANT}' and ${ORG_PRED} and user_id = '${USER}' and deleted_at is null$`));
    assert.match(studentByAccountSql(USER, TENANT, ORG), new RegExp(`${ORG_PRED} and profile_id = '${USER}' and deleted_at is null$`));
    assert.match(studentByAdmissionSql('ADM-1', TENANT, ORG), new RegExp(`${ORG_PRED} and admission_number = 'ADM-1' and deleted_at is null$`));
  });
  it('enrollments and invoices are scoped through the student\'s school', () => {
    assert.match(activeEnrollmentSql(USER, TENANT, ORG, SECTION, YEAR), new RegExp(`s\\.${ORG_PRED} and e\\.student_id = '${USER}'`));
    assert.match(invoiceInSchoolSql('INV-1', TENANT, ORG), new RegExp(`i\\.${ORG_PRED} and s\\.${ORG_PRED} and i\\.invoice_number = 'INV-1' and i\\.deleted_at is null$`));
  });
  it('the first section is a deterministic row', () => {
    assert.match(firstSectionSql(USER, TENANT), /order by created_at, id limit 1$/);
  });
  it('rejects a non-UUID id and quotes strings', () => {
    assert.throws(() => staffInSchoolSql("x'", TENANT, ORG), /not a UUID/);
    assert.throws(() => studentByAdmissionSql('a', TENANT, ''), /not a UUID/);
    assert.match(studentByAdmissionSql("O'1", TENANT, ORG), /'O''1' and deleted_at is null$/);
  });
  it('seed-data.ts has no inline tenant-only lookup of these tables', () => {
    const data = readFileSync(new URL('./seed-data.ts', import.meta.url), 'utf8');
    assert.doesNotMatch(data, /from (staff|students|student_enrollments|class_sections|invoices) where/);
  });
});

const SUBJECT = '6d5e4f30-2b1c-4d0e-9f80-7b6c5d4e3f20';
describe('seed lookups use the real unique keys', () => {
  it('class_subjects is found by (class_section_id, subject_id), not by teacher', () => {
    const sql = classSubjectSql(SECTION, SUBJECT, TENANT);
    assert.match(sql, new RegExp(`class_section_id = '${SECTION}' and subject_id = '${SUBJECT}'$`));
    assert.match(sql, /^select 'link', coalesce\(teacher_id::text, ''\) from class_subjects where tenant_id = /);
    assert.doesNotMatch(sql, /teacher_id = /);
  });
  it('a link whose teacher was released (NULL) is a row, not "no link", and is claimed by the re-seeded teacher', () => {
    assert.doesNotMatch(classSubjectSql(SECTION, SUBJECT, TENANT), /select (coalesce\(teacher_id::text, ''\)|teacher_id)/, 'a lone teacher column prints as an empty line that parseRows drops');
    // psql -At output of the three states: no link, released link (teacher_id NULL), link of a teacher.
    assert.equal(parseRows('')[0], undefined);
    assert.equal(parseRows('\n')[0], undefined, 'the old lone-column shape of a released link vanished here');
    assert.deepEqual(parseRows("link\t\n")[0], ['link', '']);
    assert.deepEqual(parseRows(`link\t${USER}\n`)[0], ['link', USER]);
    const sql = claimClassSubjectSql(SECTION, SUBJECT, TENANT, USER);
    assert.equal(
      sql,
      `update class_subjects set teacher_id = '${USER}' where tenant_id = '${TENANT}' and class_section_id = '${SECTION}' and subject_id = '${SUBJECT}' and teacher_id is null;`,
    );
    assert.throws(() => claimClassSubjectSql(SECTION, SUBJECT, TENANT, "x'"), /not a UUID/);
    const data = readFileSync(new URL('./seed-data.ts', import.meta.url), 'utf8');
    assert.match(data, /linked\[1\] === ''[\s\S]*claimClassSubjectSql\(/);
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

describe('the placement, student account and invoice lookups name what they mean', () => {
  it('a placement counts only in the same section and year, enrolled and not deleted', () => {
    const sql = activeEnrollmentSql(USER, TENANT, ORG, SECTION, YEAR);
    assert.match(sql, new RegExp(`e\\.class_section_id = '${SECTION}' and e\\.academic_year_id = '${YEAR}' and e\\.status = 'enrolled' and e\\.deleted_at is null$`));
    assert.throws(() => activeEnrollmentSql(USER, TENANT, ORG, "x'", YEAR), /not a UUID/);
  });
  it('the admission-number lookup returns the profile id, so another account\'s student is noticed', () => {
    assert.match(studentByAdmissionSql('ADM-1', TENANT, ORG), /^select id, coalesce\(profile_id::text, ''\) from students/);
    assert.doesNotThrow(() => assertStudentProfile(USER, USER, 'ADM-1'));
    assert.doesNotThrow(() => assertStudentProfile('', undefined, 'ADM-2'));
    assert.throws(() => assertStudentProfile('', USER, 'ADM-1'), /another account/);
    assert.throws(() => assertStudentProfile(YEAR, USER, 'ADM-1'), /another account/);
    assert.throws(() => assertStudentProfile(USER, undefined, 'ADM-2'), /another account/);
  });
  it('an invoice must be of the seeded school and student after it was created or found', () => {
    assert.match(invoiceFactsSql(SECTION, TENANT), new RegExp(`from invoices where id = '${SECTION}' and tenant_id = '${TENANT}'$`));
    assert.doesNotThrow(() => assertInvoiceFacts([ORG, USER], ORG, USER, 'INV-1'));
    assert.throws(() => assertInvoiceFacts(undefined, ORG, USER, 'INV-1'), /INV-1/);
    assert.throws(() => assertInvoiceFacts(['', USER], ORG, USER, 'INV-1'), /INV-1/);
    assert.throws(() => assertInvoiceFacts([ORG, YEAR], ORG, USER, 'INV-1'), /INV-1/);
  });
});
