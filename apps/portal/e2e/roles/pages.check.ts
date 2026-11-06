import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { MAX_PAGES, collectPages, nextPageCursor } from './pages.ts';

const page = (ids: string[], next?: string) => JSON.stringify({ data: ids, meta: { hasMore: next !== undefined, nextCursor: next ?? null } });

describe('nextPageCursor continues only on hasMore with a cursor', () => {
  it('returns the cursor of a page that has more', () => {
    assert.equal(nextPageCursor(page(['a'], 'c1')), 'c1');
  });
  it('stops on the last page, on a list without meta and on a non-JSON body', () => {
    assert.equal(nextPageCursor(page(['a'])), undefined);
    assert.equal(nextPageCursor(JSON.stringify({ data: [] })), undefined);
    assert.equal(nextPageCursor('<html>'), undefined);
    assert.equal(nextPageCursor(JSON.stringify({ meta: { hasMore: true, nextCursor: '' } })), undefined);
  });
});

describe('collectPages reads every page', () => {
  it('finds a record that is only on the second page', async () => {
    const seen: (string | undefined)[] = [];
    const res = await collectPages(async (after) => {
      seen.push(after);
      return { status: 200, text: after === undefined ? page(['first'], 'c1') : page(['SEEDED-INVOICE']) };
    });
    assert.deepEqual(seen, [undefined, 'c1']);
    assert.match(res.text, /SEEDED-INVOICE/);
    assert.match(res.text, /first/);
  });
  it('returns a failing page as it is', async () => {
    const res = await collectPages(async (after) => (after === undefined ? { status: 200, text: page(['a'], 'c1') } : { status: 500, text: 'boom' }));
    assert.deepEqual(res, { status: 500, text: 'boom' });
  });
  it('fails instead of looping when the cursor never ends', async () => {
    let calls = 0;
    await assert.rejects(collectPages(async () => { calls += 1; return { status: 200, text: page(['a'], 'same') }; }), /still has a next page/);
    assert.equal(calls, MAX_PAGES);
  });
  it('is what the list-leak checks read, instead of one fixed-size page', () => {
    const suite = readFileSync(new URL('./suite.ts', import.meta.url), 'utf8');
    assert.match(suite, /await collectPages\(\(after\) => call\(api, tokens\[callerTenant\], 'GET', `\$\{listPath\}\?limit=100/);
    assert.doesNotMatch(suite, /const res = await call\(api, tokens\[callerTenant\], 'GET', `\$\{listPath\}\?limit=100`\)/);
  });
});
