import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { BUGS, toleranceFor, unexplainedErrors } from './bugs.ts';
import { TEST_ROLES } from '../seed/accounts.ts';
import { ENDPOINTS, ISOLATION_TARGETS, ISOLATION_WRITES, LIST_LEAK_ENDPOINTS, foreignAccountMarkers } from './matrix.ts';
import { displayNameOf } from '../seed/names.ts';
import type { Account } from '../seed/accounts.ts';
import {
  ISOLATION_PATCH_BODY,
  ISOLATION_READ_ROLES,
  TAMPER_MARKER,
  ISOLATION_WRITE_ROLES,
  endpointExpectation,
  foreignScopes,
  isRefusalStatus,
  isolationExpectation,
  permittedMeaning,
  recordText,
  relativeLabel,
  type Endpoint,
} from './policy.ts';

// The matrix itself, not a copy: if its session-settings entry drifts, these checks fail.
const found = ENDPOINTS.find((e) => e.id === 'session-settings');
if (!found) throw new Error('matrix.ts has no session-settings endpoint');
const sessionSettings: Endpoint = found;

describe('endpoint expectations name the reason for a refusal', () => {
  it('refuses admin and principal inside the handler, not at @Roles', () => {
    assert.deepEqual(endpointExpectation(sessionSettings, 'admin'), { status: 403, reason: 'scope-helper' });
    assert.deepEqual(endpointExpectation(sessionSettings, 'principal'), { status: 403, reason: 'scope-helper' });
  });
  it('lets the owner through and refuses everyone else at the role gate', () => {
    assert.deepEqual(endpointExpectation(sessionSettings, 'owner'), { status: 200, reason: 'permitted' });
    assert.deepEqual(endpointExpectation(sessionSettings, 'finance'), { status: 403, reason: 'role-gate' });
  });
});

describe('isolation expectations', () => {
  it('allows the tenant-wide owner inside its own tenant only', () => {
    assert.equal(isolationExpectation('owner', 'A', 'A'), 'allow');
    assert.equal(isolationExpectation('owner', 'B', 'B'), 'allow');
    assert.equal(isolationExpectation('owner', 'A', 'B'), 'refuse');
    assert.equal(isolationExpectation('owner', 'B', 'A'), 'refuse');
  });
  it('refuses every school-scoped role across schools and tenants', () => {
    for (const role of ['admin', 'principal', 'finance', 'teacher', 'parent', 'student'] as const) {
      assert.equal(isolationExpectation(role, 'A', 'A'), 'refuse', role);
      assert.equal(isolationExpectation(role, 'A', 'B'), 'refuse', role);
    }
  });
  it('only tests isolation for roles that pass the role gate', () => {
    for (const role of ['principal', 'finance', 'student', 'owner'] as const) {
      assert.equal(ISOLATION_READ_ROLES.student.includes(role), false, role);
    }
    assert.deepEqual([...ISOLATION_READ_ROLES.student], ['admin', 'teacher', 'parent']);
    assert.deepEqual([...ISOLATION_WRITE_ROLES.student], ['admin']);
    assert.deepEqual([...ISOLATION_READ_ROLES.class], ['admin', 'teacher', 'principal']);
    assert.deepEqual([...ISOLATION_WRITE_ROLES.class], ['admin', 'principal']);
    assert.deepEqual([...ISOLATION_READ_ROLES.school], [...TEST_ROLES]);
  });
  it('uses the other tenant and the sibling school as foreign scopes, for either caller tenant', () => {
    assert.deepEqual(foreignScopes('A').map((s) => `${s.tenant}${s.school}`), ['As2', 'Bs1', 'Bs2']);
    assert.deepEqual(foreignScopes('B').map((s) => `${s.tenant}${s.school}`), ['As1', 'As2', 'Bs2']);
    assert.equal(relativeLabel({ tenant: 'B', school: 's2' }, 'B'), 'tenant A school 2');
    assert.equal(relativeLabel({ tenant: 'A', school: 's1' }, 'B'), 'tenant B school 1');
  });
});

describe('isRefusalStatus is the only definition of "refused"', () => {
  it('accepts 403 and 404 and nothing else', () => {
    assert.equal(isRefusalStatus(403), true);
    assert.equal(isRefusalStatus(404), true);
    for (const status of [200, 201, 204, 301, 400, 401, 405, 409, 422, 429, 500, 502, 503]) {
      assert.equal(isRefusalStatus(status), false, String(status));
    }
  });
});

describe('the matrix pins what each endpoint proves', () => {
  it('names the role-gate-only meaning of 400/404 and the success meaning of 200', () => {
    const byId = (id: string) => ENDPOINTS.find((e) => e.id === id) as Endpoint;
    assert.equal(permittedMeaning(byId('staff-list')), 'returns 200');
    assert.match(permittedMeaning(byId('staff-create')), /^passes the role gate \(empty body rejected with 400\)$/);
    assert.match(permittedMeaning(byId('student-delete')), /^passes the role gate \(unknown id answers 404\)$/);
  });
  it('sends no valid payload to a role-gate-only entry (a wrongly permitted call writes nothing)', () => {
    for (const ep of ENDPOINTS.filter((e) => e.okStatus === 400)) {
      assert.deepEqual(ep.body ?? {}, {}, ep.id);
    }
  });
  it('declares every entry\'s scope-refused roles inside its role allowlist', () => {
    for (const ep of ENDPOINTS) for (const role of ep.scopeRefused ?? []) assert.ok(ep.roles.includes(role), `${ep.id} ${role}`);
  });
});

const ok = (data: unknown) => JSON.stringify({ success: true, data });

describe('a known-bug pin applies only to the documented symptom', () => {
  it('BUG-02/03: pinned only when the call is 200 and carries the foreign marker', () => {
    const bug = BUGS['admin:iso:student:tenant A school 2'];
    assert.equal(bug.symptom({ status: 200, text: ok({ admission_number: 'E2E-A-S2-001' }) }, 'E2E-A-S2-001'), true);
    assert.equal(bug.symptom({ status: 500, text: 'boom' }, 'E2E-A-S2-001'), false);
    assert.equal(bug.symptom({ status: 401, text: 'nope' }, 'E2E-A-S2-001'), false);
    assert.equal(bug.symptom({ status: 200, text: ok({ other: 1 }) }, 'E2E-A-S2-001'), false);
  });
  it('BUG-01: pinned only for 200 {data:null}', () => {
    const bug = BUGS['admin:iso:class:tenant A school 2'];
    assert.equal(bug.symptom({ status: 200, text: ok(null) }), true);
    assert.equal(bug.symptom({ status: 200, text: ok({ id: 'x' }) }), false);
    assert.equal(bug.symptom({ status: 500, text: '' }), false);
  });
  it('BUG-04 is fixed (#336): the enrollment create has no pin, so a returning 500 stays red', () => {
    assert.equal(BUGS['admin:api:enrollment-create'], undefined);
    assert.deepEqual([...new Set(Object.values(BUGS).map((b) => b.id))].sort(), ['BUG-01', 'BUG-02', 'BUG-03', 'BUG-05', 'BUG-06', 'BUG-07']);
  });
  it('BUG-07: foreign invoice pinned for admin and finance, only for 200 {data:null}', () => {
    for (const role of ['admin', 'finance']) {
      for (const label of ['tenant A school 2', 'tenant B school 1', 'tenant B school 2']) {
        const bug = BUGS[`${role}:iso:invoice:${label}`];
        assert.equal(bug?.id, 'BUG-07', `${role} ${label}`);
        assert.equal(bug.symptom({ status: 200, text: ok(null) }), true);
        assert.equal(bug.symptom({ status: 200, text: ok({ id: 'x' }) }), false);
        assert.equal(bug.symptom({ status: 500, text: '' }), false);
      }
    }
    assert.equal(BUGS['owner:iso:invoice:tenant B school 1'], undefined);
  });
  it('BUG-05/06: pinned only for the crash and the 403 on communication/settings', () => {
    const crash = BUGS['student:ui:/student/attendance'];
    assert.equal(crash.symptom({ text: 'Something went wrong', errors: [] }), false, 'the generic error boundary is not the documented bug');
    assert.equal(crash.symptom({ text: 'Something went wrong', errors: ['pageerror: x is undefined'] }), false);
    assert.equal(crash.symptom({ text: 'fine', errors: ['pageerror: x.filter is not a function'] }), false, 'another .filter crash is not BUG-05');
    assert.equal(crash.symptom({ text: 'fine', errors: ['pageerror: attendanceRecords.filter is not a function'] }), true);
    assert.equal(crash.symptom({ text: 'fine', errors: ['HTTP 500 GET /api/v1/x'] }), false);
    assert.equal(crash.symptom({ text: 'Something went wrong Error: attendanceRecords.filter is not a function', errors: [] }), true, 'the console line may land after the snapshot');
    const settings = BUGS['admin:ui:/admin/school-settings'];
    assert.equal(settings.symptom({ text: '', errors: ['HTTP 403 GET /api/v1/communication/settings'] }), true);
    assert.equal(settings.symptom({ text: '', errors: ['HTTP 500 GET /api/v1/communication/settings'] }), false);
  });
  it('BUG-03 is not pinned for the tenant-wide owner (its own tenant school is a legitimate read)', () => {
    assert.equal(BUGS['owner:iso:school:tenant A school 2'], undefined);
    assert.notEqual(BUGS['admin:iso:school:tenant A school 2'], undefined);
  });
});

describe('a pinned UI bug excuses only what the bug causes', () => {
  const crash = BUGS['student:ui:/student/attendance'];
  const settings = BUGS['admin:ui:/admin/school-settings'];

  it('BUG-06 tolerates the refused communication/settings call and no other console error', () => {
    const observed = { text: 'School Settings', errors: ['HTTP 403 GET /api/v1/communication/settings', 'HTTP 500 GET /api/v1/students', 'pageerror: boom'] };
    const tolerance = toleranceFor(settings, observed);
    assert.ok(tolerance);
    assert.equal(tolerance.crashPage, false, 'the heading and text assertions stay strict');
    assert.deepEqual(unexplainedErrors(observed.errors, tolerance), ['HTTP 500 GET /api/v1/students', 'pageerror: boom']);
  });
  it('BUG-05 tolerates the crash page and its own error lines, not an unrelated failure', () => {
    const observed = {
      text: 'Something went wrong',
      errors: ['pageerror: attendanceRecords.filter is not a function', 'The above error occurred in the <ChildAttendance> component:', 'HTTP 500 GET /api/v1/attendance'],
    };
    const tolerance = toleranceFor(crash, observed);
    assert.equal(tolerance?.crashPage, true);
    assert.deepEqual(unexplainedErrors(observed.errors, tolerance), ['HTTP 500 GET /api/v1/attendance']);
  });
  it('applies no tolerance when the documented symptom is absent, so a fixed bug is judged strictly', () => {
    const observed = { text: 'fine', errors: ['HTTP 500 GET /api/v1/x'] };
    assert.equal(toleranceFor(crash, observed), undefined);
    assert.equal(toleranceFor(settings, observed), undefined);
    assert.equal(toleranceFor(undefined, observed), undefined);
    assert.deepEqual(unexplainedErrors(observed.errors, undefined), observed.errors);
  });
});

describe('the cross-tenant checks cover invoices, not only students, classes and schools', () => {
  it('reads and lists invoices for exactly the roles that pass the invoice role gate', () => {
    assert.deepEqual([...ISOLATION_READ_ROLES.invoice], ['admin', 'finance']);
    assert.ok(ISOLATION_TARGETS.some((t) => t.kind === 'invoice' && t.path('X') === '/finance/invoices/X'));
    assert.ok(LIST_LEAK_ENDPOINTS.includes('/finance/invoices'));
    const list = ENDPOINTS.find((e) => e.id === 'invoice-list');
    assert.deepEqual(list?.roles, ['admin', 'finance']);
    assert.equal(list?.path(), '/finance/invoices');
  });
});

describe('cross-tenant writes cover invoices, and the real tenant write is undone', () => {
  it('PATCHes a foreign invoice only as the roles that pass the invoice write gate', () => {
    assert.deepEqual([...ISOLATION_WRITE_ROLES.invoice], ['admin', 'finance']);
    assert.ok(ISOLATION_WRITES.some((t) => t.kind === 'invoice' && t.path('X') === '/finance/invoices/X'));
  });
  it('gives the session-settings write (a real tenant write for the owner) a restore step', () => {
    assert.equal(typeof sessionSettings.restore, 'function');
  });
});

describe('the list leak check also looks for foreign display names', () => {
  const account = (role: Account['role'], tenant: Account['tenant'], school: Account['school'], n: number): Account => ({
    key: `${role}${tenant}`, role, tenant, school, email: `${role}.${tenant}@e2e.test`, password: 'x',
    userId: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  });
  const accounts = [
    account('teacher', 'A', 's1', 1), account('seeder2', 'A', 's2', 2), account('teacher', 'B', 's1', 3), account('owner', 'B', null, 4),
  ];
  it('lists the name of every foreign account next to its email and id', () => {
    const markers = foreignAccountMarkers(accounts, 'A');
    for (const name of [displayNameOf('seeder2', 'A'), displayNameOf('teacher', 'B'), displayNameOf('owner', 'B')]) assert.ok(markers.includes(name), name);
    assert.ok(markers.includes('teacher.B@e2e.test'));
  });
  it('never lists an account of the caller\'s own school', () => {
    const markers = foreignAccountMarkers(accounts, 'A');
    assert.ok(!markers.includes(displayNameOf('teacher', 'A')));
    assert.ok(!markers.includes('teacher.A@e2e.test'));
  });
});

describe('the cross-scope PATCH probe sends a real change', () => {
  it('has a non-empty body with the tamper marker for every isolation write', () => {
    for (const target of ISOLATION_WRITES) {
      const body = ISOLATION_PATCH_BODY[target.kind];
      assert.ok(Object.keys(body).length > 0, `${target.kind} body is empty`);
      assert.ok(Object.values(body).includes(TAMPER_MARKER), target.kind);
    }
  });
});

describe('every known bug is named in a comment (CTO ruling R1)', () => {
  it('has a BUG-0n comment directly above each definition', () => {
    const source = readFileSync(new URL('./bugs.ts', import.meta.url), 'utf8');
    const ids = [...source.matchAll(/^\s+id: '(BUG-\d+)',$/gm)].map((m) => m[1]);
    assert.equal(ids.length, 6);
    for (const id of ids) assert.match(source, new RegExp(`// ${id}: [^\\n]*\\nconst \\w+: KnownBug = \\{\\n  id: '${id}'`), id);
  });
});

describe('recordText compares a record without the per-call envelope meta', () => {
  const body = (timestamp: string, title: string) => JSON.stringify({ success: true, data: { id: 'x', title }, meta: { timestamp } });
  it('two reads of an untouched record are equal although their timestamps differ', () => {
    assert.equal(recordText(body('t1', 'A')), recordText(body('t2', 'A')));
  });
  it('a changed field still differs', () => {
    assert.notEqual(recordText(body('t1', 'A')), recordText(body('t1', TAMPER_MARKER)));
  });
  it('a body that is not an object envelope is compared as is', () => {
    assert.equal(recordText('<html>'), '<html>');
    assert.equal(recordText('[1]'), '[1]');
    assert.equal(recordText('null'), 'null');
  });
});
