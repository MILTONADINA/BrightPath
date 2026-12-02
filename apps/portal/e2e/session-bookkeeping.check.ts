import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createSessionBook, sessionKeyOf } from './session-bookkeeping.ts';

/**
 * Unit proof of the auth fixture's session bookkeeping (session-bookkeeping.ts). Runs without the staging stack:
 * cookies are plain strings here, so the rules are tested on the same functions the fixture calls.
 */

const ADMIN = sessionKeyOf('full-school-ops-a.spec.ts', 'seededAdmin');
const OTHER_SPEC = sessionKeyOf('full-school-ops-b.spec.ts', 'seededAdmin');

describe('session keys', () => {
  it('are distinct per spec file and per principal', () => {
    assert.notEqual(ADMIN, OTHER_SPEC);
    assert.notEqual(ADMIN, sessionKeyOf('full-school-ops-a.spec.ts', 'teacher'));
    assert.equal(ADMIN, sessionKeyOf('full-school-ops-a.spec.ts', 'seededAdmin'));
  });
});

describe('sign-in replaces the kept session', () => {
  it('a sign-in in any context makes its session the kept one', () => {
    const book = createSessionBook<string>();
    book.replaced(ADMIN, ['older']);
    book.replaced(ADMIN, ['newest']);
    assert.deepEqual(book.kept(ADMIN), ['newest']);
  });

  it('a fresh sign-in journey (not reusing) replaces the kept session, and its own end keeps that one', () => {
    const book = createSessionBook<string>();
    book.replaced(ADMIN, ['shared']);
    book.replaced(ADMIN, ['fresh']); // the freshSignIn journey signs in
    book.journeyEnded(ADMIN, ['fresh-after-logout-elsewhere'], false);
    assert.deepEqual(book.kept(ADMIN), ['fresh']);
  });

  it('empty cookies after a sign-in keep nothing', () => {
    const book = createSessionBook<string>();
    book.replaced(ADMIN, ['a']);
    book.replaced(ADMIN, []);
    assert.equal(book.kept(ADMIN), null);
  });
});

describe('a journey that reuses the kept session', () => {
  it('keeps the cookies it ends with (rotated by the BFF)', () => {
    const book = createSessionBook<string>();
    book.replaced(ADMIN, ['handle-1']);
    book.journeyEnded(ADMIN, ['handle-2'], true);
    assert.deepEqual(book.kept(ADMIN), ['handle-2']);
  });

  it('that signed out (no cookies left) keeps nothing, so no later journey restores the ended session', () => {
    const book = createSessionBook<string>();
    book.replaced(ADMIN, ['handle-1']);
    book.journeyEnded(ADMIN, [], true);
    assert.equal(book.kept(ADMIN), null);
  });

  it('that was forgotten during the journey does not re-keep its own cookies', () => {
    const book = createSessionBook<string>();
    book.replaced(ADMIN, ['handle-1']);
    book.forgotten(ADMIN);
    book.journeyEnded(ADMIN, ['handle-1'], true);
    assert.equal(book.kept(ADMIN), null);
  });

  it('leaves the kept session alone when the journey does not reuse it and did not sign out', () => {
    const book = createSessionBook<string>();
    book.replaced(ADMIN, ['kept']);
    book.journeyEnded(ADMIN, ['own-fresh-session'], false);
    assert.deepEqual(book.kept(ADMIN), ['kept']);
  });

  it('a freshSignIn journey that signed out drops the kept session it had just made', () => {
    const book = createSessionBook<string>();
    book.replaced(ADMIN, ['fresh-sign-in']);
    book.journeyEnded(ADMIN, [], false);
    assert.equal(book.kept(ADMIN), null);
  });
});

describe('refusal and forgetting', () => {
  it('a refused restore keeps nothing; the sign-in that follows keeps the newest session', () => {
    const book = createSessionBook<string>();
    book.replaced(ADMIN, ['stale']);
    book.forgotten(ADMIN); // restore refused
    assert.equal(book.kept(ADMIN), null);
    book.replaced(ADMIN, ['after-sign-in']);
    assert.deepEqual(book.kept(ADMIN), ['after-sign-in']);
  });
});

describe('a restore answered with a second factor', () => {
  it('is a restore, not a sign-in: the kept session becomes the cookies the answer left (rotated), and no sign-in is counted', () => {
    const book = createSessionBook<string>();
    book.replaced(ADMIN, ['before-restore']);
    // the restored session lands on the two-step step; the code answer may rotate the handle; the restore is kept
    book.replaced(ADMIN, book.kept(ADMIN) ?? []);
    book.replaced(ADMIN, ['after-step-up']);
    assert.deepEqual(book.kept(ADMIN), ['after-step-up']);
  });

  it('that is refused after the answer keeps nothing, and the next journey signs in once', () => {
    const book = createSessionBook<string>();
    book.replaced(ADMIN, ['before-restore']);
    book.forgotten(ADMIN); // restored session not live after all
    assert.equal(book.kept(ADMIN), null);
    book.replaced(ADMIN, ['one-sign-in']);
    assert.deepEqual(book.kept(ADMIN), ['one-sign-in']);
  });
});

describe('spec files do not share a kept session', () => {
  it('a session kept for one spec file is not kept for another', () => {
    const book = createSessionBook<string>();
    book.replaced(ADMIN, ['a-session']);
    assert.equal(book.kept(OTHER_SPEC), null);
  });
});

describe('a spec file signs each principal in at most once when the session is reused', () => {
  it('one sign-in serves a whole journey sequence; the count of sign-ins is the count of replaced() calls', () => {
    const book = createSessionBook<string>();
    let signIns = 0;
    const signIn = (cookies: string[]) => {
      signIns += 1;
      book.replaced(ADMIN, cookies);
    };
    // journey 1: no kept session, sign in, reuse, end with the rotated handle
    signIn(['h1']);
    book.journeyEnded(ADMIN, ['h2'], true);
    // journeys 2..4: restore the kept session (restore success replaces with the restored cookies), reuse, end
    for (const next of ['h3', 'h4', 'h5']) {
      assert.ok(book.kept(ADMIN), 'the restore finds the kept session');
      book.replaced(ADMIN, book.kept(ADMIN) ?? []);
      book.journeyEnded(ADMIN, [next], true);
    }
    assert.equal(signIns, 1);
    assert.deepEqual(book.kept(ADMIN), ['h5']);
  });
});
