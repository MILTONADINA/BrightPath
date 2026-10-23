import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createdId, expect2xx, unique, withCleanup } from './writes.ts';

const UUID = '3f2b8c1e-9a4d-4e57-8b21-0c6d5a7e9f10';
const reply = (status: number, data: unknown) => ({ status, text: JSON.stringify({ success: true, data }) });

describe('createdId accepts only a 2xx answer that carries a UUID', () => {
  it('returns the id of a created record', () => {
    assert.equal(createdId(reply(201, { id: UUID }), 'student'), UUID);
  });
  it('rejects a 400, a 2xx without an id, a non-UUID id and a non-JSON body', () => {
    assert.throws(() => createdId(reply(400, { id: UUID }), 'student'));
    assert.throws(() => createdId(reply(201, {}), 'student'), /not a UUID/);
    assert.throws(() => createdId(reply(201, { id: '../x' }), 'student'), /not a UUID/);
    assert.throws(() => createdId({ status: 201, text: '<html>' }, 'student'), /not a UUID/);
  });
  it('treats 3xx, 4xx and 5xx as failures of expect2xx', () => {
    for (const status of [199, 300, 404, 409, 500]) assert.throws(() => expect2xx(reply(status, null), 'x'), String(status));
    assert.doesNotThrow(() => expect2xx(reply(204, null), 'x'));
  });
});

describe('withCleanup undoes the records, newest first, and surfaces a failed cleanup', () => {
  it('runs every cleanup in reverse order after a passing body', async () => {
    const order: string[] = [];
    await withCleanup(async (defer) => {
      defer('first', async () => { order.push('first'); });
      defer('second', async () => { order.push('second'); });
    });
    assert.deepEqual(order, ['second', 'first']);
  });
  it('still cleans up when the body fails, and rethrows the body failure', async () => {
    const order: string[] = [];
    await assert.rejects(
      withCleanup(async (defer) => {
        defer('created', async () => { order.push('created'); });
        throw new Error('body failed');
      }),
      /body failed/,
    );
    assert.deepEqual(order, ['created']);
  });
  it('fails the test when a cleanup fails, after running the remaining ones', async () => {
    const order: string[] = [];
    await assert.rejects(
      withCleanup(async (defer) => {
        defer('outer', async () => { order.push('outer'); });
        defer('inner', async () => { throw new Error('delete refused'); });
      }),
    );
    assert.deepEqual(order, ['outer']);
  });
  it('makes unique suffixes', () => {
    assert.notEqual(unique(), unique());
  });
});
