import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseAccounts, type AccountsFile } from './accounts.ts';
import { learnerFirstName } from './names.ts';

const id = (n: number): string => `3f2b8c1e-9a4d-4e57-8b21-${String(n).padStart(12, '0')}`;

function school(base: number) {
  return {
    orgId: id(base), schoolId: id(base + 1), classId: id(base + 2), studentId: id(base + 3),
    admissionNumber: `E2E-${base}`, gradeLevelId: id(base + 4),
  };
}

function valid(): AccountsFile {
  return {
    generatedAt: '2026-10-22T00:00:00.000Z',
    accounts: [{ key: 'A.admin', role: 'admin', tenant: 'A', school: 's1', email: 'e@e2e.brightpath.test', password: 'p', userId: id(900) }],
    tenants: {
      A: { id: id(1), rootOrgId: id(2), academicYearId: id(3), schools: { s1: school(10), s2: school(20) } },
      B: { id: id(4), rootOrgId: id(5), academicYearId: id(6), schools: { s1: school(30), s2: school(40) } },
    },
  };
}

const parse = (mutate: (f: AccountsFile) => void): AccountsFile => {
  const f = valid();
  mutate(f);
  return parseAccounts(JSON.stringify(f));
};

describe('readAccounts validates the file it reads', () => {
  it('accepts a complete file', () => {
    assert.equal(parse(() => undefined).tenants.A.schools.s1.studentId, id(13));
  });
  it('rejects an empty id, which would make every includes() leak check pass vacuously', () => {
    assert.throws(() => parse((f) => { f.tenants.B.schools.s2.studentId = ''; }), /not a UUID/);
    assert.throws(() => parse((f) => { f.tenants.A.id = ''; }), /not a UUID/);
    assert.throws(() => parse((f) => { f.accounts[0].userId = ''; }), /not a UUID/);
  });
  it('rejects an empty admission number, which is also a leak marker', () => {
    assert.throws(() => parse((f) => { f.tenants.A.schools.s1.admissionNumber = ''; }), /admission number is missing/);
  });
  it('rejects tenants A and B with the same id', () => {
    assert.throws(() => parse((f) => { f.tenants.B.id = f.tenants.A.id; }), /same id/);
  });
  it('rejects two schools that share a record id', () => {
    assert.throws(() => parse((f) => { f.tenants.B.schools.s1.classId = f.tenants.A.schools.s1.classId; }), /share a record id/);
  });
  it('rejects non-JSON and a wrong shape', () => {
    assert.throws(() => parseAccounts('{'), /not valid JSON/);
    assert.throws(() => parseAccounts('[]'), /unexpected shape/);
    assert.throws(() => parseAccounts('{"accounts":[],"tenants":{}}'), /Tenant A is missing/);
  });
});

describe('the seeded student name is shared by the seed and the admin journey', () => {
  it('has one definition, and it is not the name nothing ever created', () => {
    assert.equal(learnerFirstName('A', 's1'), 'LearnerAs1');
    assert.notEqual(learnerFirstName('A', 's1'), 'Stu');
  });
});
