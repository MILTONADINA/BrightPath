import type { NewAccount, SchoolKey, SchoolRefs, TenantKey, TenantRefs } from './accounts';
import type { LocalEnv } from './local-env';
import { api, dataOf, firstId, gotrue, provisioningKey, q, requireUuid, signIn, sql } from './seed-io';
import { admissionNumberOf, className, storedAdmissionNumber, invoiceNumberOf, learnerFirstName, siblingClassName, siblingFirstName } from './names';
import { ensureMember, mkAccount } from './seed-people';
import {
  activeEnrollmentSql, assertInvoiceFacts, assertStudentProfile, claimClassSubjectSql, classSubjectSql, firstSectionSql, invoiceFactsSql, invoiceInSchoolSql, setYearCurrentSql, staffInSchoolSql, studentByAccountSql, studentByAdmissionSql, yearByNameSql,
} from './school-scope';
import {
  activateProfileSql, assertE2eEmail, linkGuardianUserSql, mirrorTenantProblem, mirrorUserTenantSql, organizationInTenantSql, releaseIdentitySql,
  staleMirrorEmailSql, upsertMirrorUserSql,
} from './tenant-scope';

type Row = { id?: string };

/** An id read back from the database: a UUID or undefined (no row). Anything else throws. */
const one = (env: LocalEnv, query: string): string | undefined => firstId('database id', sql(env, query));

function must(label: string, r: { status: number; body: unknown }): Row {
  if (r.status < 200 || r.status >= 300) {
    const message = (r.body as { error?: { message?: string } })?.error?.message ?? '';
    throw new Error(`${label} failed (HTTP ${r.status}) ${message}`.trim());
  }
  return dataOf<Row>(r);
}

/** The id of a created record; anything but a UUID stops the seed before it reaches a SQL literal. */
function mustId(label: string, r: { status: number; body: unknown }): string {
  return requireUuid(`${label} id`, must(label, r).id);
}

const YEAR_NAME = 'E2E 2026';

/** Academic year is tenant-wide, so the tenant-wide seeder creates it. */
export async function ensureYear(env: LocalEnv, tenantId: string, seederToken: string): Promise<string> {
  requireUuid('tenant id', tenantId);
  const known = sql(env, yearByNameSql(tenantId, YEAR_NAME))[0];
  if (known) {
    const yearId = requireUuid('stored academic year id', known[0]);
    if (known[1] === 'true') return yearId;
    // The flag was cleared since the last run: the seeded records need it, so put it back (the write is a no-op while another year is current).
    sql(env, setYearCurrentSql(yearId, tenantId));
    if (sql(env, yearByNameSql(tenantId, YEAR_NAME))[0]?.[1] !== 'true') {
      throw new Error('The E2E academic year is not current and another year of the tenant is; make it current before seeding.');
    }
    return yearId;
  }
  const r = await api(env, seederToken, 'POST', '/academic-years', {
    name: YEAR_NAME,
    start_date: '2026-01-05T00:00:00.000Z',
    end_date: '2026-12-18T00:00:00.000Z',
    is_current: true,
  });
  return mustId('academic year', r);
}

/** Staff accounts are created by POST /staff (it provisions the Auth user, profile and role row). */
export async function ensureStaffAccount(
  env: LocalEnv,
  adminToken: string,
  acct: NewAccount,
  tenantId: string,
  orgId: string,
  fullName: string,
  staffRole: string,
): Promise<string> {
  assertE2eEmail(acct.email);
  requireUuid('tenant id', tenantId);
  requireUuid('organization id', orgId);
  // POST /staff would write the account into whichever organization it is given.
  if (!one(env, organizationInTenantSql(orgId, tenantId))) {
    throw new Error(`Organization of ${acct.key} does not belong to the tenant; refusing to provision staff into it.`);
  }
  let userId = one(env, `select id from auth.users where email = ${q(acct.email)}`);
  if (!userId || !one(env, staffInSchoolSql(userId, tenantId, orgId))) {
    // No staff row of THIS tenant yet: clear any bootstrap-only identity from an
    // earlier run so POST /staff can provision the account (each attempt carries its
    // own Idempotency-Key, so a failed earlier attempt needs no audit-row cleanup). The release is tenant- and school-scoped and refuses (before deleting anything)
    // a user that has a profile, staff or role rows in another tenant or in another school of this one.
    if (userId) {
      sql(env, releaseIdentitySql(userId, tenantId, orgId));
      const removed = await gotrue(env, `/auth/v1/admin/users/${userId}`, { method: 'DELETE' });
      // 404: already gone, which is the state wanted. Anything else leaves the old user behind.
      if (removed.status !== 200 && removed.status !== 404) {
        throw new Error(`Could not delete the stale auth user of ${acct.key} (HTTP ${removed.status}).`);
      }
      userId = undefined;
    }
  }
  if (!userId) {
    const r = await api(env, adminToken, 'POST', '/staff', {
      fullName,
      email: acct.email,
      role: staffRole,
      hireDate: '2026-01-05',
      organizationId: orgId,
    }, { 'Idempotency-Key': provisioningKey() });
    must(`staff ${acct.role}`, r);
    userId = one(env, `select id from auth.users where email = ${q(acct.email)}`);
    // POST /staff took the organization from the body: prove the new row is in that school.
    if (userId && !one(env, staffInSchoolSql(userId, tenantId, orgId))) {
      throw new Error(`Staff account ${acct.key} was provisioned outside the seeded school.`);
    }
  }
  if (!userId) throw new Error(`Staff account ${acct.key} was not provisioned.`);
  const reset = await gotrue(env, `/auth/v1/admin/users/${userId}`, {
    method: 'PUT',
    body: JSON.stringify({ password: acct.password, email_confirm: true }),
  });
  if (reset.status !== 200) throw new Error(`Could not set password for ${acct.key} (HTTP ${reset.status}).`);
  sql(env, activateProfileSql(userId, tenantId));
  return userId;
}

type SchoolSeed = {
  env: LocalEnv;
  t: TenantKey;
  s: SchoolKey;
  tenantId: string;
  orgId: string;
  yearId: string;
  adminToken: string;
  seederToken: string;
  teacherUserId?: string;
  studentAccount?: { acct: NewAccount; userId: string };
  parent?: { acct: NewAccount; userId: string };
};

/** `teacher` is explicit: a missing teacher id then throws instead of silently skipping the teacher setup. */
async function ensureClass(x: SchoolSeed, name: string, teacher: boolean): Promise<{ classId: string; gradeLevelId: string }> {
  let gradeLevelId = one(x.env, `select id from grade_levels where tenant_id = ${q(x.tenantId)} and organization_id = ${q(x.orgId)} and code = 'F1'`);
  if (!gradeLevelId) {
    const r = await api(x.env, x.adminToken, 'POST', '/classes/grade-levels', { name: 'Form 1', code: 'F1', level: 9, education_level: 'secondary' });
    gradeLevelId = mustId('grade level', r);
  }
  // Class names are unique per tenant+year, so each class of each school gets its own.
  let classId = one(x.env, `select id from classes where tenant_id = ${q(x.tenantId)} and organization_id = ${q(x.orgId)} and academic_year_id = ${q(x.yearId)} and name = ${q(name)}`);
  if (!classId) {
    const intent = crypto.randomUUID();
    const r = await api(x.env, x.adminToken, 'POST', '/classes', {
      name, organization_id: x.orgId, academic_year_id: x.yearId, grade_level_id: gradeLevelId, capacity: 40, intent_id: intent,
    }, { 'Idempotency-Key': intent });
    classId = mustId('class', r);
  }
  if (teacher) {
    const teacherUserId = requireUuid('teacher user id', x.teacherUserId);
    const staffId = one(x.env, staffInSchoolSql(teacherUserId, x.tenantId, x.orgId));
    if (!staffId) throw new Error('Teacher has no staff row after provisioning.');
    must('class teacher', await api(x.env, x.adminToken, 'PATCH', `/classes/${classId}`, { class_teacher_id: staffId }));
    const code = `MATH-${x.t}${x.s.toUpperCase()}`;
    let subjectId = one(x.env, `select id from subjects where tenant_id = ${q(x.tenantId)} and code = ${q(code)}`);
    if (!subjectId) {
      subjectId = mustId('subject', await api(x.env, x.seederToken, 'POST', '/academic/subjects', { name: `Mathematics ${x.t}${x.s}`, code }));
    }
    // The teacher's class list is built from class_subjects (see /teacher/classes), which
    // POST /timetables/assign-teacher writes.
    const section = one(x.env, firstSectionSql(classId, x.tenantId));
    if (!section) throw new Error(`No class section for class in school ${x.s}.`);
    // The lookup key is (class_section_id, subject_id): a row of another teacher is a conflict, not a missing row.
    const linked = sql(x.env, classSubjectSql(section, subjectId, x.tenantId))[0];
    if (linked === undefined) {
      must('teacher assignment', await api(x.env, x.adminToken, 'POST', '/timetables/assign-teacher', {
        userId: teacherUserId, subjectId, classId: section,
      }));
    } else if (linked[1] === '') {
      // The earlier teacher account was released (teacher_id SET NULL): the link is still there, only its teacher is gone.
      sql(x.env, claimClassSubjectSql(section, subjectId, x.tenantId, teacherUserId));
    } else if (linked[1] !== teacherUserId) {
      throw new Error(`Subject ${code} of school ${x.s} is already assigned to another teacher; remove that assignment before seeding.`);
    }
    // The backend's teaching relationship (taughtByStaff) is the section's class teacher or a timetable entry; a
    // class_subjects link alone grants no student read. Idempotent: it sets the same staff row every run.
    must('section class teacher', await api(x.env, x.adminToken, 'POST', '/imports/staff/assign-class-teacher', {
      classSectionId: section, teacherId: teacherUserId,
    }));
  }
  return { classId, gradeLevelId };
}

/**
 * n = 1 is the primary student (with the student account and the parent link);
 * n = 2 is a plain same-school sibling in the same class.
 */
async function ensureStudent(x: SchoolSeed, classId: string, gradeLevelId: string, n: 1 | 2): Promise<{ studentId: string; admissionNumber: string }> {
  const account = n === 1 ? x.studentAccount : undefined;
  let admissionNumber = admissionNumberOf(x.t, x.s, n);
  const byAccount = account
    ? sql(x.env, studentByAccountSql(account.userId, x.tenantId, x.orgId))[0]
    : undefined;
  if (byAccount) admissionNumber = storedAdmissionNumber(byAccount[1]);
  let studentId = byAccount ? requireUuid('stored student id', byAccount[0]) : undefined;
  if (!studentId) {
    const byNumber = sql(x.env, studentByAdmissionSql(admissionNumber, x.tenantId, x.orgId))[0];
    if (byNumber) {
      assertStudentProfile(byNumber[1], account?.userId, admissionNumber);
      studentId = requireUuid('stored student id', byNumber[0]);
    }
  }
  if (!studentId) {
    const body = {
      first_name: n === 1 ? learnerFirstName(x.t, x.s) : siblingFirstName(x.t, x.s), last_name: 'E2E', admission_number: admissionNumber,
      date_of_birth: '2012-03-04', gender: 'female', enrollment_date: '2026-01-05', organization_id: x.orgId,
    };
    if (account) {
      const r = await api(x.env, x.adminToken, 'POST', '/students/provisioned-account', { ...body, profile_id: requireUuid('student user id', account.userId) });
      studentId = mustId('provisioned student', r);
    } else {
      studentId = mustId('student', await api(x.env, x.adminToken, 'POST', '/students', body));
    }
  }
  // Placement goes through the bulk endpoint, the one that takes the section and the grade level together.
  const section = one(x.env, firstSectionSql(classId, x.tenantId));
  if (!section) throw new Error(`No class section for class in school ${x.s}.`);
  if (!one(x.env, activeEnrollmentSql(studentId, x.tenantId, x.orgId, section, x.yearId))) {
    must('enrolment', await api(x.env, x.adminToken, 'POST', '/enrollments/bulk-students', {
      studentIds: [studentId], classSectionId: section, gradeLevelId, academicYearId: x.yearId,
    }));
  }
  if (n === 1 && x.parent) await linkParent(x, studentId, x.parent);
  return { studentId, admissionNumber };
}

/** Guardian row is tenant-wide (seeder); the account link is a bootstrap column write. */
async function linkParent(x: SchoolSeed, studentId: string, parent: { acct: NewAccount; userId: string }) {
  const linked = one(x.env, `select sg.id from student_guardians sg join guardians g on g.id = sg.guardian_id and g.tenant_id = sg.tenant_id where sg.tenant_id = ${q(x.tenantId)} and sg.student_id = ${q(studentId)} and g.user_id = ${q(parent.userId)}`);
  if (linked) return;
  let guardianId = one(x.env, `select id from guardians where tenant_id = ${q(x.tenantId)} and email = ${q(parent.acct.email)}`);
  if (!guardianId) {
    const r = await api(x.env, x.seederToken, 'POST', '/guardians', {
      first_name: 'Parent', last_name: `E2E${x.t}`, phone_primary: '+254700000009', email: parent.acct.email,
    });
    guardianId = mustId('guardian', r);
  }
  const stale = sql(x.env, staleMirrorEmailSql(parent.userId, parent.acct.email));
  if (stale.length > 0) throw new Error(`public.users already holds the email of the ${parent.acct.key} account under another id; refusing to link it.`);
  sql(x.env, upsertMirrorUserSql(parent.userId, x.tenantId, parent.acct.email, `E2E${x.t}`));
  // The upsert leaves a row of another tenant untouched; name that case here
  // instead of letting the guardian update fail later with a foreign-key error.
  const problem = mirrorTenantProblem(sql(x.env, mirrorUserTenantSql(parent.userId))[0]?.[0], x.tenantId, parent.acct.key);
  if (problem) throw new Error(problem);
  // The statement only claims a guardian without an account (or the same one): zero rows means it belongs to another user.
  if (sql(x.env, linkGuardianUserSql(guardianId, parent.userId, x.tenantId)).length !== 1) {
    throw new Error(`The guardian of the ${parent.acct.key} account is linked to another user; refusing to overwrite it.`);
  }
  must('guardian link', await api(x.env, x.adminToken, 'POST', '/guardians/link', {
    student_id: studentId, guardian_id: guardianId, relationship: 'mother',
  }));
}

/** One invoice per school, through the real endpoint: the invoice leak checks need a record to look for. */
async function ensureInvoice(x: SchoolSeed, studentId: string): Promise<{ invoiceId: string; invoiceNumber: string }> {
  const invoiceNumber = invoiceNumberOf(x.t, x.s);
  let invoiceId = one(x.env, invoiceInSchoolSql(invoiceNumber, x.tenantId, x.orgId));
  if (!invoiceId) {
    invoiceId = mustId('invoice', await api(x.env, x.adminToken, 'POST', '/finance/invoices', {
      invoice_number: invoiceNumber, student_id: studentId, academic_year_id: x.yearId,
      issue_date: '2026-01-05', due_date: '2026-03-31',
      subtotal: '1000.00', total_amount: '1000.00', status: 'pending', items: [{ description: 'E2E tuition', amount: '1000.00' }],
    }));
  }
  assertInvoiceFacts(sql(x.env, invoiceFactsSql(invoiceId, x.tenantId))[0], x.orgId, studentId, invoiceNumber);
  return { invoiceId, invoiceNumber };
}

export async function seedSchool(
  env: LocalEnv, t: TenantKey, s: SchoolKey, tenant: { id: string }, org: { orgId: string; schoolId: string },
  yearId: string, tokens: { admin: string; seeder: string },
  people: Pick<SchoolSeed, 'teacherUserId' | 'studentAccount' | 'parent'>,
): Promise<SchoolRefs> {
  // Every id below is written into SQL literals by the helpers: validate them once, before any I/O.
  requireUuid('tenant id', tenant.id);
  requireUuid('school organization id', org.orgId);
  requireUuid('academic year id', yearId);
  const x: SchoolSeed = { env, t, s, tenantId: tenant.id, orgId: org.orgId, yearId, adminToken: tokens.admin, seederToken: tokens.seeder, ...people };
  const { classId, gradeLevelId } = await ensureClass(x, className(s), people.teacherUserId !== undefined);
  const sibling = await ensureClass(x, siblingClassName(s), false);
  const { studentId, admissionNumber } = await ensureStudent(x, classId, gradeLevelId, 1);
  const second = await ensureStudent(x, classId, gradeLevelId, 2);
  const invoice = await ensureInvoice(x, studentId);
  return {
    orgId: org.orgId, schoolId: org.schoolId, classId, studentId, admissionNumber, gradeLevelId,
    siblingClassId: sibling.classId, siblingStudentId: second.studentId, siblingAdmissionNumber: second.admissionNumber,
    invoiceId: invoice.invoiceId, invoiceNumber: invoice.invoiceNumber,
  };
}

export type { TenantRefs };
export { ensureMember, mkAccount, signIn };
