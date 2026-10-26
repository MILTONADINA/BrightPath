import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { className, classNamePattern, displayNameOf, storedAdmissionNumber, teacherName } from './names.ts';

describe('shared seed names', () => {
  it('matches the class name as a whole token only', () => {
    const re = classNamePattern('s1');
    assert.ok(re.test('Class 1A'));
    assert.ok(re.test('1A\n'));
    for (const text of ['11A', '1AB', 'Form 21A', 'x1Ay']) assert.ok(!re.test(text), text);
    assert.equal(className('s2'), '1B');
  });
  it('names the teacher from one place', () => {
    assert.equal(teacherName('A'), 'E2E Teacher A');
    assert.equal(displayNameOf('teacher', 'A'), teacherName('A'));
  });
  it('keeps a stored admission number and refuses to invent one for an empty value', () => {
    assert.equal(storedAdmissionNumber('ADM-7'), 'ADM-7');
    for (const empty of [undefined, '', '  ']) assert.throws(() => storedAdmissionNumber(empty), /no admission number/);
  });
  it('gives every role a distinct display name per tenant', () => {
    const roles = ['owner', 'seeder', 'seeder2', 'admin', 'principal', 'finance', 'teacher', 'parent', 'student'] as const;
    const names = roles.flatMap((r) => [displayNameOf(r, 'A'), displayNameOf(r, 'B')]);
    assert.equal(new Set(names).size, names.length);
  });
});
