import type { NewAccount, SchoolKey, SchoolRefs, TenantKey, TenantRefs } from './accounts';
import type { LocalEnv } from './local-env';
import { api, dataOf, gotrue, q, requireUuid, signIn, sql } from './seed-io';
import { className, learnerFirstName } from './names';
import { ensureMember, mkAccount } from './seed-people';
import {
  activateProfileSql, assertE2eEmail, linkGuardianUserSql, mirrorTenantProblem, mirrorUserTenantSql, releaseIdentitySql, upsertMirrorUserSql,
} from './tenant-scope';

type Row = { id?: string };

const one = (env: LocalEnv, query: string): string | undefined => sql(env, query)[0]?.[0];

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

/** Academic year is tenant-wide, so the tenant-wide seeder creates it. */
export async function ensureYear(env: LocalEnv, tenantId: string, seederToken: string): Promise<string> {
  const known = one(env, `select id from academic_years where tenant_id = ${q(tenantId)} and name = 'E2E 2026'`);
  if (known) return known;
  const r = await api(env, seederToken, 'POST', '/academic-years', {
    name: 'E2E 2026',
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
  let userId = one(env, `select id from auth.users where email = ${q(acct.email)}`);
  if (!userId || !one(env, `select id from staff where tenant_id = ${q(tenantId)} and user_id = ${q(userId)}`)) {
    // No staff row of THIS tenant yet: clear any bootstrap-only identity and failed
    // provisioning attempt from an earlier run so POST /staff can provision the
    // account. The release is tenant-scoped and refuses (before deleting anything)
    // a user that has a profile or role rows in another tenant.
    if (userId) {
      sql(env, releaseIdentitySql(userId, tenantId));
      const removed = await gotrue(env, `/auth/v1/admin/users/${userId}`, { method: 'DELETE' });
      // 404: already gone, which is the state wanted. Anything else leaves the old user behind.
      if (removed.status !== 200 && removed.status !== 404) {
        throw new Error(`Could not delete the stale auth user of ${acct.key} (HTTP ${removed.status}).`);
      }
      userId = undefined;
    }
    // Tenant-scoped: only this tenant's audit rows for this account are cleared.
    sql(env, `delete from security_audit_events where tenant_id = ${q(tenantId)} and metadata->>'normalized_email' = ${q(acct.email.toLowerCase())};`);
  }
  if (!userId) {
    const r = await api(env, adminToken, 'POST', '/staff', {
      fullName,
      email: acct.email,
      role: staffRole,
      hireDate: '2026-01-05',
      organizationId: orgId,
    });
    must(`staff ${acct.role}`, r);
    userId = one(env, `select id from auth.users where email = ${q(acct.email)}`);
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

async function ensureClass(x: SchoolSeed): Promise<{ classId: string; gradeLevelId: string }> {
  let gradeLevelId = one(x.env, `select id from grade_levels where tenant_id = ${q(x.tenantId)} and organization_id = ${q(x.orgId)} and code = 'F1'`);
  if (!gradeLevelId) {
    const r = await api(x.env, x.adminToken, 'POST', '/classes/grade-levels', { name: 'Form 1', code: 'F1', level: 9, education_level: 'secondary' });
    gradeLevelId = mustId('grade level', r);
  }
  // Class names are unique per tenant+year, so each school gets its own.
  const name = className(x.s);
  let classId = one(x.env, `select id from classes where tenant_id = ${q(x.tenantId)} and organization_id = ${q(x.orgId)} and name = ${q(name)}`);
  if (!classId) {
    const r = await api(x.env, x.adminToken, 'POST', '/classes', {
      name, organization_id: x.orgId, academic_year_id: x.yearId, grade_level_id: gradeLevelId, capacity: 40,
    });
    classId = mustId('class', r);
  }
  if (x.teacherUserId) {
    const staffId = one(x.env, `select id from staff where tenant_id = ${q(x.tenantId)} and user_id = ${q(x.teacherUserId)}`);
    if (!staffId) throw new Error('Teacher has no staff row after provisioning.');
    must('class teacher', await api(x.env, x.adminToken, 'PATCH', `/classes/${classId}`, { class_teacher_id: staffId }));
    const code = `MATH-${x.t}${x.s.toUpperCase()}`;
    let subjectId = one(x.env, `select id from subjects where tenant_id = ${q(x.tenantId)} and code = ${q(code)}`);
    if (!subjectId) {
      subjectId = mustId('subject', await api(x.env, x.seederToken, 'POST', '/academic/subjects', { name: `Mathematics ${x.t}${x.s}`, code }));
    }
    // The teacher's class list is built from class_subjects (see /teacher/classes), which
    // POST /timetables/assign-teacher writes. POST /staff/assignments answered 500 while
    // this seed was written; it is not a pinned bug in bugs.ts, so the seed avoids it.
    const section = one(x.env, `select id from class_sections where tenant_id = ${q(x.tenantId)} and class_id = ${q(classId)}`);
    if (!section) throw new Error(`No class section for class in school ${x.s}.`);
    if (!one(x.env, `select id from class_subjects where tenant_id = ${q(x.tenantId)} and class_section_id = ${q(section)} and teacher_id = ${q(x.teacherUserId)}`)) {
      must('teacher assignment', await api(x.env, x.adminToken, 'POST', '/timetables/assign-teacher', {
        userId: x.teacherUserId, subjectId, classId: section,
      }));
    }
  }
  return { classId, gradeLevelId };
}

async function ensureStudent(x: SchoolSeed, classId: string, gradeLevelId: string): Promise<{ studentId: string; admissionNumber: string }> {
  let admissionNumber = `E2E-${x.t}-${x.s.toUpperCase()}-001`;
  const byAccount = x.studentAccount
    ? sql(x.env, `select id, admission_number from students where tenant_id = ${q(x.tenantId)} and profile_id = ${q(x.studentAccount.userId)}`)[0]
    : undefined;
  if (byAccount) admissionNumber = byAccount[1];
  let studentId = byAccount?.[0] ?? one(x.env, `select id from students where tenant_id = ${q(x.tenantId)} and admission_number = ${q(admissionNumber)}`);
  if (!studentId) {
    const body = {
      first_name: learnerFirstName(x.t, x.s), last_name: 'E2E', admission_number: admissionNumber,
      date_of_birth: '2012-03-04', gender: 'female', enrollment_date: '2026-01-05', organization_id: x.orgId,
    };
    if (x.studentAccount) {
      const r = await api(x.env, x.adminToken, 'POST', '/students/provisioned-account', { ...body, profile_id: x.studentAccount.userId });
      studentId = mustId('provisioned student', r);
    } else {
      studentId = mustId('student', await api(x.env, x.adminToken, 'POST', '/students', body));
    }
  }
  // POST /academic/enrollment returns 500 (see bug list), so placement uses the bulk endpoint.
  if (!one(x.env, `select id from student_enrollments where tenant_id = ${q(x.tenantId)} and student_id = ${q(studentId)} and deleted_at is null`)) {
    const section = one(x.env, `select id from class_sections where tenant_id = ${q(x.tenantId)} and class_id = ${q(classId)}`);
    if (!section) throw new Error(`No class section for class in school ${x.s}.`);
    must('enrolment', await api(x.env, x.adminToken, 'POST', '/enrollments/bulk-students', {
      studentIds: [studentId], classSectionId: section, gradeLevelId, academicYearId: x.yearId,
    }));
  }
  if (x.parent) await linkParent(x, studentId, x.parent);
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
  sql(x.env, upsertMirrorUserSql(parent.userId, x.tenantId, parent.acct.email, `E2E${x.t}`));
  // `on conflict do nothing` keeps a row of another tenant silently; name that case here
  // instead of letting the guardian update fail later with a foreign-key error.
  const problem = mirrorTenantProblem(one(x.env, mirrorUserTenantSql(parent.userId)), x.tenantId, parent.acct.key);
  if (problem) throw new Error(problem);
  sql(x.env, linkGuardianUserSql(guardianId, parent.userId, x.tenantId));
  must('guardian link', await api(x.env, x.adminToken, 'POST', '/guardians/link', {
    student_id: studentId, guardian_id: guardianId, relationship: 'mother',
  }));
}

export async function seedSchool(
  env: LocalEnv, t: TenantKey, s: SchoolKey, tenant: { id: string }, org: { orgId: string; schoolId: string },
  yearId: string, tokens: { admin: string; seeder: string },
  people: Pick<SchoolSeed, 'teacherUserId' | 'studentAccount' | 'parent'>,
): Promise<SchoolRefs> {
  const x: SchoolSeed = { env, t, s, tenantId: tenant.id, orgId: org.orgId, yearId, adminToken: tokens.admin, seederToken: tokens.seeder, ...people };
  const { classId, gradeLevelId } = await ensureClass(x);
  const { studentId, admissionNumber } = await ensureStudent(x, classId, gradeLevelId);
  return { orgId: org.orgId, schoolId: org.schoolId, classId, studentId, admissionNumber, gradeLevelId };
}

export type { TenantRefs };
export { ensureMember, mkAccount, signIn };
