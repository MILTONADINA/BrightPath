import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { overdueFromRow, ownOverdueSql, parseOverdue } from './overdue.ts';

const TENANT = '7a1c2d3e-4b5f-4a6b-8c7d-9e0f1a2b3c4d';
const ORG = '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

describe('the overdue-fees expectation is limited to the caller\'s own school', () => {
  it('filters by tenant AND organization, outstanding statuses and past due dates', () => {
    const sql = ownOverdueSql(TENANT, ORG);
    assert.match(sql, new RegExp(`tenant_id = '${TENANT}' and organization_id = '${ORG}'`));
    assert.match(sql, /status in \('pending', 'partial', 'overdue'\)/);
    assert.match(sql, /due_date < \(now\(\) at time zone coalesce\(\(select timezone from tenants where id = '[0-9a-f-]+'\), 'UTC'\)\)::date/);
    assert.doesNotMatch(sql, /current_date/, 'the tenant-local day, like the backend');
    assert.match(sql, /deleted_at is null/);
  });
  it('rejects a non-UUID scope before it reaches SQL', () => {
    assert.throws(() => ownOverdueSql(TENANT, "x'; --"), /not a UUID/);
    assert.throws(() => ownOverdueSql('', ORG), /not a UUID/);
  });
  it('parses the answer and the database row into the same shape', () => {
    const text = JSON.stringify({ success: true, data: { count: 1, total: '1000.00', currency: 'KES' } });
    assert.deepEqual(parseOverdue(text), { count: 1, total: 1000 });
    assert.deepEqual(overdueFromRow(['1', '1000.00']), { count: 1, total: 1000 });
    assert.equal(parseOverdue('<html>'), undefined);
    assert.equal(parseOverdue(JSON.stringify({ data: { count: '1', total: '1' } })), undefined);
    assert.throws(() => overdueFromRow(undefined), /malformed/);
  });
  it('tells a school-only aggregate from a tenant-wide one', () => {
    assert.notDeepEqual(overdueFromRow(['1', '1000.00']), overdueFromRow(['2', '2000.00']));
  });
});
