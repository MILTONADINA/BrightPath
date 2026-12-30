import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { portalRelativeLink } from './list-a-in-app-link.ts';

/** The link reader's pure part: the journey opens the shown link on the portal under test, never on the origin it names. */
describe('portalRelativeLink', () => {
  it('keeps the path and the fragment and drops the origin', () => {
    assert.equal(portalRelativeLink('https://portal.example/accept#t=abc&purpose=setup'), '/accept#t=abc&purpose=setup');
    assert.equal(portalRelativeLink('https://portal.example/auth/recovery#token=xyz'), '/auth/recovery#token=xyz');
  });

  it('refuses a value that is not a URL instead of guessing', () => {
    assert.throws(() => portalRelativeLink('not a link'));
  });
});
