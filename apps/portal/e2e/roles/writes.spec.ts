import { expect, request as pwRequest, test, type APIRequestContext } from '@playwright/test';
import { firstId, gotrue, q, sql } from '../seed/seed-io';
import { releaseIdentitySql } from '../seed/tenant-scope';
import { acct, call, getData, getLocal, tokenFor } from './support';
import {
  WRITE_INVOICE_PREFIX, createdId, deletePlacementsSql, deleteWriteInvoiceSql, expect2xx, guardianLinkCountSql, inactiveClassCountSql,
  offboardedStaffCountSql, placementCountSql, softDeletedStudentCountSql, unique, withCleanup,
} from './writes';

/**
 * Success paths of the write endpoints. matrix.ts sends empty bodies, so it
 * proves the role gate only; here a VALID body is sent and a 2xx is asserted,
 * then the DELETE calls undo what the API can undo (newest first, and a failed
 * cleanup fails the test). The API removes only guardians and their links for
 * real; it soft-deletes students and staff, deactivates classes and cancels
 * invoices, so those rows stay behind on every run as deleted, inactive or
 * cancelled records. Two leftovers would break later runs and are therefore
 * removed by local SQL scoped to the tenant and to the one record the test
 * created: enrollment_history rows count against class capacity and cancelled
 * invoices fill the invoice list.
 * Everything runs against the local seed tenant A, school 1.
 */
const tenant = () => getData().tenants.A;
const s1 = () => tenant().schools.s1;

test.describe('write paths succeed with a valid body; the cleanup undoes what the API can undo', () => {
  let api: APIRequestContext;
  let admin: string;
  let finance: string;
  let teacher: string;
  let principal: string;
  // Guardian create/delete is tenant-wide only (guardians.service create); the school-scoped admin gets 403/404.
  let seeder: string;

  test.beforeAll(async () => {
    api = await pwRequest.newContext();
    admin = await tokenFor(api, acct('A', 'admin'));
    finance = await tokenFor(api, acct('A', 'finance'));
    teacher = await tokenFor(api, acct('A', 'teacher'));
    principal = await tokenFor(api, acct('A', 'principal'));
    seeder = await tokenFor(api, acct('A', 'seeder'));
  });
  test.afterAll(async () => {
    await api?.dispose();
  });

  const classBody = (name: string) => ({
    name, organization_id: s1().orgId, academic_year_id: tenant().academicYearId, grade_level_id: s1().gradeLevelId, capacity: 40,
  });
  // POST /classes carries one intent per request (feature 31 AS-CI).
  const postClassAs = (request: Parameters<typeof call>[0], token: string, name: string) => {
    const intent = crypto.randomUUID();
    return call(request, token, 'POST', '/classes', { ...classBody(name), intent_id: intent }, { 'Idempotency-Key': intent });
  };
  const guardianBody = () => ({
    first_name: 'Write', last_name: 'Guardian', phone_primary: `+2547${Math.floor(Math.random() * 1e8).toString().padStart(8, '0')}`,
    email: `e2e.guardian.${unique()}@e2e.brightpath.test`,
  });
  const invoiceBody = (number: string) => ({
    invoice_number: number, student_id: s1().studentId, academic_year_id: tenant().academicYearId,
    issue_date: '2026-01-05', due_date: '2026-03-31',
    subtotal: '100.00', total_amount: '100.00', items: [{ description: 'E2E write test', amount: '100.00' }],
  });

  const studentBody = (admissionNumber: string) => ({
    first_name: 'Write', last_name: 'E2E', admission_number: admissionNumber,
    date_of_birth: '2012-03-04', gender: 'female', enrollment_date: '2026-01-05', organization_id: s1().orgId,
  });

  /** Hard-deletes a row the API only soft-deletes or cancels; exactly one row must go. */
  const purgeRow = (statement: string, what: string): void => {
    expect(sql(getLocal(), statement).length, `${what}: rows removed`).toBe(1);
  };
  const purgeInvoice = (id: string): void => purgeRow(deleteWriteInvoiceSql(id, tenant().id), 'remove cancelled invoice');

  const removeOk = async (token: string, route: string, what: string): Promise<void> => {
    expect2xx(await call(api, token, 'DELETE', route), what);
  };
  const countOf = (statement: string): string | undefined => sql(getLocal(), statement)[0]?.[0];
  /** DELETE answered 2xx AND the row is in the state the test title promises, read back from the database. */
  const removeStudent = async (token: string, id: string): Promise<void> => {
    await removeOk(token, `/students/${id}`, 'delete student');
    expect(countOf(softDeletedStudentCountSql(id, tenant().id)), 'the deleted student is soft-deleted (row kept, deleted_at set)').toBe('1');
  };
  const removeClass = async (token: string, id: string): Promise<void> => {
    await removeOk(token, `/classes/${id}`, 'delete class');
    expect(countOf(inactiveClassCountSql(id, tenant().id)), 'the deleted class is deactivated (row kept, is_active false)').toBe('1');
  };
  const expectLinks = (studentId: string, guardianId: string, want: '0' | '1', what: string): void => {
    expect(countOf(guardianLinkCountSql(studentId, guardianId, tenant().id)), what).toBe(want);
  };
  const removeLink = async (token: string, studentId: string, guardianId: string): Promise<void> => {
    await removeOk(token, `/guardians/link/${studentId}/${guardianId}`, 'unlink guardian');
    expectLinks(studentId, guardianId, '0', 'the unlinked guardian link is gone');
  };

  test('[allowed] admin POST /students creates a student that can be read, and DELETE /students/:id soft-deletes it', async () => {
    await withCleanup(async (defer) => {
      const admission = `E2E-W-${unique()}`;
      const id = createdId(await call(api, admin, 'POST', '/students', studentBody(admission)), 'create student');
      defer('delete student', () => removeStudent(admin, id));
      const read = await call(api, admin, 'GET', `/students/${id}`);
      expect(read.status, read.text.slice(0, 200)).toBe(200);
      expect(read.text).toContain(admission);
    });
  });

  test('[allowed] admin POST /classes creates a class that can be read, and DELETE /classes/:id deactivates it', async () => {
    await withCleanup(async (defer) => {
      const name = `W${unique()}`;
      const id = createdId(await postClassAs(api, admin, name), 'create class');
      defer('delete class', () => removeClass(admin, id));
      const read = await call(api, admin, 'GET', `/classes/${id}`);
      expect(read.status, read.text.slice(0, 200)).toBe(200);
      expect(read.text).toContain(name);
    });
  });

  test('[allowed] admin POST /staff provisions a teacher, and DELETE /staff/:id soft-deletes it and the cleanup removes its identity and Auth user', async () => {
    const local = getLocal();
    const email = `e2e.writes.${unique()}@e2e.brightpath.test`;
    await withCleanup(async (defer) => {
      // Registered before the call: a half-provisioned account is removed too.
      defer('remove staff, identity and Auth user', async () => {
        const userId = firstId('auth user id', sql(local, `select id from auth.users where email = ${q(email)}`));
        if (!userId) return;
        const staffId = firstId('staff id', sql(local, `select id from staff where tenant_id = ${q(tenant().id)} and user_id = ${q(userId)}`));
        if (staffId) {
          await removeOk(admin, `/staff/${staffId}`, 'delete staff');
          expect(countOf(offboardedStaffCountSql(staffId, tenant().id)), 'the deleted staff member is soft-deleted and terminated (row kept)').toBe('1');
        }
        sql(local, releaseIdentitySql(userId, tenant().id, s1().orgId));
        const removed = await gotrue(local, `/auth/v1/admin/users/${userId}`, { method: 'DELETE' });
        // The user was just read from auth.users: anything but 200 is a failed deletion, not "already gone".
        expect(removed.status, 'delete Auth user').toBe(200);
      });
      const res = await call(api, admin, 'POST', '/staff', {
        fullName: 'E2E Writes Teacher', email, role: 'teacher', hireDate: '2026-01-05', organizationId: s1().orgId,
      }, { 'Idempotency-Key': `e2e-roles-writes-${unique()}` });
      expect2xx(res, 'create staff');
      const created = sql(local, `select s.id from staff s join auth.users u on u.id = s.user_id where s.tenant_id = ${q(tenant().id)} and s.organization_id = ${q(s1().orgId)} and u.email = ${q(email)}`);
      expect(created.length, 'the staff row of the created account, in school 1').toBe(1);
    });
  });

  test('[allowed] admin POST /guardians/link links a new guardian to a new student, and the cleanup unlinks and deletes both', async () => {
    await withCleanup(async (defer) => {
      const studentId = createdId(await call(api, admin, 'POST', '/students', studentBody(`E2E-W-${unique()}`)), 'create student');
      defer('delete student', () => removeStudent(admin, studentId));
      const guardianId = createdId(await call(api, seeder, 'POST', '/guardians', guardianBody()), 'create guardian');
      defer('delete guardian', () => removeOk(seeder, `/guardians/${guardianId}`, 'delete guardian'));
      const link = await call(api, admin, 'POST', '/guardians/link', { student_id: studentId, guardian_id: guardianId, relationship: 'mother' });
      expect2xx(link, 'link guardian');
      defer('unlink guardian', () => removeLink(admin, studentId, guardianId));
      expectLinks(studentId, guardianId, '1', 'the link row written by POST /guardians/link');
    });
  });

  test('[allowed] finance POST /finance/invoices creates an invoice that can be read, then it is cancelled and its row deleted by cleanup', async () => {
    await withCleanup(async (defer) => {
      const number = `${WRITE_INVOICE_PREFIX}-${unique()}`;
      const id = createdId(await call(api, finance, 'POST', '/finance/invoices', invoiceBody(number)), 'create invoice');
      defer('remove cancelled invoice', async () => purgeInvoice(id));
      defer('cancel invoice', async () => {
        const cancelled = await call(api, finance, 'POST', `/finance/invoices/${id}/cancel`);
        expect2xx(cancelled, 'cancel invoice');
      });
      const read = await call(api, finance, 'GET', `/finance/invoices/${id}`);
      expect(read.status, read.text.slice(0, 200)).toBe(200);
      expect(read.text).toContain(number);
    });
  });

  // The remaining permitted callers of matrix.ts (which proves only their role gate with an empty body).
  test('[allowed] teacher POST /students creates a student that admin can read, and admin deletes it', async () => {
    await withCleanup(async (defer) => {
      const admission = `E2E-W-${unique()}`;
      const id = createdId(await call(api, teacher, 'POST', '/students', studentBody(admission)), 'teacher create student');
      defer('delete student', () => removeStudent(admin, id));
      const read = await call(api, admin, 'GET', `/students/${id}`);
      expect(read.status, read.text.slice(0, 200)).toBe(200);
      expect(read.text).toContain(admission);
    });
  });

  test('[allowed] principal POST /classes creates a class that can be read, and DELETE /classes/:id deactivates it', async () => {
    await withCleanup(async (defer) => {
      const name = `P${unique()}`;
      const id = createdId(await postClassAs(api, principal, name), 'principal create class');
      defer('delete class', () => removeClass(principal, id));
      const read = await call(api, principal, 'GET', `/classes/${id}`);
      expect(read.status, read.text.slice(0, 200)).toBe(200);
      expect(read.text).toContain(name);
    });
  });

  test('[allowed] principal POST /guardians/link links a guardian to a student, and the cleanup unlinks and deletes both', async () => {
    await withCleanup(async (defer) => {
      const studentId = createdId(await call(api, admin, 'POST', '/students', studentBody(`E2E-W-${unique()}`)), 'create student');
      defer('delete student', () => removeStudent(admin, studentId));
      const guardianId = createdId(await call(api, seeder, 'POST', '/guardians', guardianBody()), 'create guardian');
      defer('delete guardian', () => removeOk(seeder, `/guardians/${guardianId}`, 'delete guardian'));
      const link = await call(api, principal, 'POST', '/guardians/link', { student_id: studentId, guardian_id: guardianId, relationship: 'father' });
      expect2xx(link, 'principal link guardian');
      defer('unlink guardian', () => removeLink(admin, studentId, guardianId));
      expectLinks(studentId, guardianId, '1', 'the link row written by POST /guardians/link');
    });
  });

  test('[allowed] admin POST /finance/invoices creates an invoice that can be read, then it is cancelled and its row deleted by cleanup', async () => {
    await withCleanup(async (defer) => {
      const number = `${WRITE_INVOICE_PREFIX}A-${unique()}`;
      const id = createdId(await call(api, admin, 'POST', '/finance/invoices', invoiceBody(number)), 'admin create invoice');
      defer('remove cancelled invoice', async () => purgeInvoice(id));
      defer('cancel invoice', async () => {
        expect2xx(await call(api, finance, 'POST', `/finance/invoices/${id}/cancel`), 'cancel invoice');
      });
      const read = await call(api, admin, 'GET', `/finance/invoices/${id}`);
      expect(read.status, read.text.slice(0, 200)).toBe(200);
      expect(read.text).toContain(number);
    });
  });

  test('[allowed] admin POST /academic/enrollment places a student that has no placement (201), and the cleanup deletes the placement row', async () => {
    await withCleanup(async (defer) => {
      const studentId = createdId(await call(api, admin, 'POST', '/students', studentBody(`E2E-W-${unique()}`)), 'create student');
      defer('delete student', () => removeStudent(admin, studentId));
      // Registered before the call and run before the student delete: a placement written by a failed attempt is removed too.
      defer('remove the placement', async () => {
        expect(sql(getLocal(), deletePlacementsSql(studentId, tenant().id)).length, 'placement rows removed').toBeLessThanOrEqual(1);
      });
      const res = await call(api, admin, 'POST', '/academic/enrollment', { student_id: studentId, class_id: s1().classId });
      expect(res.status, res.text.slice(0, 200)).toBe(201);
      // A 201 that wrote nothing must fail: exactly one placement row has to exist for this student now.
      expect(sql(getLocal(), placementCountSql(studentId, tenant().id))[0]?.[0], 'placement rows written by the 201').toBe('1');
    });
  });
});

/**
 * The isolation checks only mean something if the SAME school's records are
 * readable: a backend that refused everything would pass them. The seed gives
 * every school a second class, a second student and an invoice for this.
 */
test.describe('records of the caller\'s own school are readable', () => {
  let api: APIRequestContext;
  let admin: string;
  let finance: string;

  test.beforeAll(async () => {
    api = await pwRequest.newContext();
    admin = await tokenFor(api, acct('A', 'admin'));
    finance = await tokenFor(api, acct('A', 'finance'));
  });
  test.afterAll(async () => {
    await api?.dispose();
  });

  test('[allowed] admin reads the sibling student of its own school', async () => {
    const res = await call(api, admin, 'GET', `/students/${s1().siblingStudentId}`);
    expect(res.status, res.text.slice(0, 200)).toBe(200);
    expect(res.text).toContain(s1().siblingAdmissionNumber);
  });

  test('[allowed] admin reads the sibling class of its own school', async () => {
    const res = await call(api, admin, 'GET', `/classes/${s1().siblingClassId}`);
    expect(res.status, res.text.slice(0, 200)).toBe(200);
    expect(res.text).toContain(s1().siblingClassId);
  });

  test('[allowed] finance reads the seeded invoice of its own school', async () => {
    const res = await call(api, finance, 'GET', `/finance/invoices/${s1().invoiceId}`);
    expect(res.status, res.text.slice(0, 200)).toBe(200);
    expect(res.text).toContain(s1().invoiceNumber);
  });
});
