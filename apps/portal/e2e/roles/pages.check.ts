import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { MAX_PAGES, collectPages, nextPageQuery } from './pages.ts';

// Keyset shape (invoices and other cursor lists).
const page = (ids: string[], next?: string) => JSON.stringify({ data: ids, meta: { hasMore: next !== undefined, nextCursor: next ?? null } });
// Offset shape, exactly as backend/src/classes/classes-list-query.helper.ts returns it.
const offsetPage = (ids: string[], pageNo: number, total: number, limit = 100) =>
  JSON.stringify({ data: ids, meta: { total, page: pageNo, limit, hasMore: pageNo * limit < total } });

describe('nextPageQuery continues only on hasMore', () => {
  it('follows a keyset cursor', () => {
    assert.equal(nextPageQuery(page(['a'], 'c 1')), '&after=c%201');
  });
  it('follows an offset page number', () => {
    assert.equal(nextPageQuery(offsetPage(['a'], 1, 150)), '&page=2');
  });
  it('stops on the last page, on a list without meta and on a non-JSON body', () => {
    assert.equal(nextPageQuery(page(['a'])), undefined);
    assert.equal(nextPageQuery(offsetPage(['a'], 2, 150)), undefined);
    assert.equal(nextPageQuery(JSON.stringify({ data: [] })), undefined);
    assert.equal(nextPageQuery('<html>'), undefined);
    assert.equal(nextPageQuery(JSON.stringify({ meta: { hasMore: true, nextCursor: '' } })), undefined);
    assert.equal(nextPageQuery(JSON.stringify({ meta: { hasMore: true, page: 0 } })), undefined);
  });
});

describe('collectPages reads every page', () => {
  it('finds a record that is only on the second keyset page', async () => {
    const seen: string[] = [];
    const res = await collectPages(async (next) => {
      seen.push(next);
      return { status: 200, text: next === '' ? page(['first'], 'c1') : page(['SEEDED-INVOICE']) };
    });
    assert.deepEqual(seen, ['', '&after=c1']);
    assert.match(res.text, /SEEDED-INVOICE/);
    assert.match(res.text, /first/);
  });
  it('finds a class that is only on the second offset page (/classes with more than 100 rows)', async () => {
    const seen: string[] = [];
    const res = await collectPages(async (next) => {
      seen.push(next);
      return { status: 200, text: next === '' ? offsetPage(['class-1'], 1, 101) : offsetPage(['FOREIGN-CLASS'], 2, 101) };
    });
    assert.deepEqual(seen, ['', '&page=2']);
    assert.match(res.text, /FOREIGN-CLASS/);
  });
  it('returns a failing page as it is', async () => {
    const res = await collectPages(async (next) => (next === '' ? { status: 200, text: page(['a'], 'c1') } : { status: 500, text: 'boom' }));
    assert.deepEqual(res, { status: 500, text: 'boom' });
  });
  it('fails instead of looping when the cursor never ends', async () => {
    let calls = 0;
    await assert.rejects(collectPages(async () => { calls += 1; return { status: 200, text: page(['a'], 'same') }; }), /still has a next page/);
    assert.equal(calls, MAX_PAGES);
  });
  it('is what the list-leak checks read, instead of one fixed-size page', () => {
    const suite = readFileSync(new URL('./suite.ts', import.meta.url), 'utf8');
    assert.match(suite, /await collectPages\(\(nextQuery\) => call\(api, tokens\[callerTenant\], 'GET', `\$\{listPath\}\?limit=100\$\{nextQuery\}`\)/);
    assert.doesNotMatch(suite, /const res = await call\(api, tokens\[callerTenant\], 'GET', `\$\{listPath\}\?limit=100`\)/);
  });
});
