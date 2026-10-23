import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { className, classNamePattern, teacherName } from './names.ts';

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
  });
});
