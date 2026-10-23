import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BUGS } from './bugs.ts';
import {
  ISOLATION_READ_ROLES,
  ISOLATION_WRITE_ROLES,
  endpointExpectation,
  foreignScopes,
  isolationExpectation,
  relativeLabel,
  type Endpoint,
} from './policy.ts';

const sessionSettings: Endpoint = {
  id: 'session-settings', method: 'PATCH', path: () => '/auth/session-settings',
  roles: ['admin', 'principal', 'owner'], scopeRefused: ['admin', 'principal'], okStatus: 200,
};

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
  });
  it('uses the other tenant and the sibling school as foreign scopes, for either caller tenant', () => {
    assert.deepEqual(foreignScopes('A').map((s) => `${s.tenant}${s.school}`), ['As2', 'Bs1', 'Bs2']);
    assert.deepEqual(foreignScopes('B').map((s) => `${s.tenant}${s.school}`), ['As1', 'As2', 'Bs2']);
    assert.equal(relativeLabel({ tenant: 'B', school: 's2' }, 'B'), 'tenant A school 2');
    assert.equal(relativeLabel({ tenant: 'A', school: 's1' }, 'B'), 'tenant B school 1');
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
  it('BUG-04: pinned only for HTTP 500, not for a timeout-shaped 401 or 400', () => {
    const bug = BUGS['admin:api:enrollment-create'];
    assert.equal(bug.symptom({ status: 500, text: '' }), true);
    assert.equal(bug.symptom({ status: 401, text: '' }), false);
    assert.equal(bug.symptom({ status: 400, text: '' }), false);
  });
  it('BUG-05/06: pinned only for the crash and the 403 on communication/settings', () => {
    const crash = BUGS['student:ui:/student/attendance'];
    assert.equal(crash.symptom({ text: 'Something went wrong', errors: [] }), true);
    assert.equal(crash.symptom({ text: 'fine', errors: ['pageerror: x.filter is not a function'] }), true);
    assert.equal(crash.symptom({ text: 'fine', errors: ['HTTP 500 GET /api/v1/x'] }), false);
    const settings = BUGS['admin:ui:/admin/school-settings'];
    assert.equal(settings.symptom({ text: '', errors: ['HTTP 403 GET /api/v1/communication/settings'] }), true);
    assert.equal(settings.symptom({ text: '', errors: ['HTTP 500 GET /api/v1/communication/settings'] }), false);
  });
  it('BUG-03 is not pinned for the tenant-wide owner (its own tenant school is a legitimate read)', () => {
    assert.equal(BUGS['owner:iso:school:tenant A school 2'], undefined);
    assert.notEqual(BUGS['admin:iso:school:tenant A school 2'], undefined);
  });
});
