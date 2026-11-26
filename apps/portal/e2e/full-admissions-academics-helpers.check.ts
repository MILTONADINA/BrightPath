import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ADMISSIONS_FIXTURE_KEYS,
  findQueueRow,
  isOnPath,
  resolveAdmissionsFixtures,
  runTag,
} from './full-admissions-academics-helpers.ts';

describe('full admissions and academics helpers', () => {
  it('reads each seeded value from the environment, trimmed, and leaves absent ones empty', () => {
    const got = resolveAdmissionsFixtures({ E2E_ADMISSIONS_APPLICATION_ID: '  abc ' });
    assert.equal(got.E2E_ADMISSIONS_APPLICATION_ID, 'abc');
    assert.equal(got.E2E_REPORT_CARD_TERM_ID, '');
    assert.deepEqual(Object.keys(got), [...ADMISSIONS_FIXTURE_KEYS]);
  });
  it('matches a path ignoring a trailing slash and the query, but not a sibling path', () => {
    assert.equal(isOnPath('http://x/admissions/applications/?a=1', '/admissions/applications'), true);
    assert.equal(isOnPath('http://x/admissions/leads', '/admissions/applications'), false);
    assert.equal(isOnPath('http://x/exports/42', '/exports'), false);
  });
  it('finds one application in the enveloped page and in a bare page, never by state alone', () => {
    const enveloped = { success: true, data: { data: [{ id: 'a1', state: 'SUBMITTED' }, { id: 'a2', state: 'DECIDED' }] } };
    assert.deepEqual(findQueueRow(enveloped, 'a2'), { id: 'a2', state: 'DECIDED' });
    assert.deepEqual(findQueueRow({ data: [{ id: 'a1', state: 'DRAFT' }] }, 'a1'), { id: 'a1', state: 'DRAFT' });
    assert.equal(findQueueRow(enveloped, 'zz'), undefined);
    assert.equal(findQueueRow(null, 'a1'), undefined);
  });
  it('builds a stable upper-case run tag', () => {
    assert.equal(runTag(35), 'Z');
  });
});
