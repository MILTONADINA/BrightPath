import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

/** Separate host collection: migration corpus is outside backend-only mount. */
const proof = String.raw`
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = process.cwd();
const require = createRequire(resolve(root, 'backend/package.json'));
require('ts-node/register/transpile-only');
const { Prisma } = require('@prisma/client');
const { ProcurementGovernanceService } = require(resolve(root, 'backend/src/finance/procurement-governance.service.ts'));
const store = require(resolve(root, 'backend/src/finance/procurement-governance-store.helper.ts'));
const { encodeCreatedAtCursor } = require(resolve(root, 'backend/src/common/keyset-pagination.helper.ts'));
const { FinanceProcurementService } = require(resolve(root, 'backend/src/finance/finance-procurement.service.ts'));
const { replayChain, compare, expectedColumns, actualColumns } = await import(pathToFileURL(resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs')).href);
const { readFileSync } = await import('node:fs');
const { db, files, failures } = await replayChain(resolve(root, 'supabase/migrations'));

const T = randomUUID(), T2 = randomUUID(), G = randomUUID(), O = randomUUID(), O2 = randomUUID(), OX = randomUUID();
const DRAFTER = randomUUID(), APPROVER = randomUUID(), XD = randomUUID(), XA = randomUUID();
let failAudit = false;
const named = new Set([[O, APPROVER], [O2, APPROVER], [OX, XA]].map(([s, p]) => s + ':' + p));
const families = [];
const approvers = { isNamedApprover: async (school, family, person) => { families.push(family); return named.has(school + ':' + person); } };

function sqlOf(args) { return Array.isArray(args[0]) ? Prisma.sql(args[0], ...args.slice(1)) : args[0]; }
const identifier = (name) => { assert.match(name, /^[a-z_0-9]+$/); return '"' + name + '"'; };
function adapter(client) {
  const where = (filter, values) => Object.entries(filter ?? {}).map(([column, expected]) => {
    if (expected !== null && typeof expected === 'object' && !(expected instanceof Date)) {
      assert.ok(Array.isArray(expected.in), 'unsupported filter ' + column);
      if (!expected.in.length) return 'FALSE';
      return identifier(column) + ' IN (' + expected.in.map((v) => '$' + values.push(v)).join(',') + ')';
    }
    return identifier(column) + ' = $' + values.push(expected);
  });
  const find = (table) => async ({ where: filter, take, omit } = {}) => {
    const values = [];
    const clauses = where(filter, values);
    const rows = (await client.query('SELECT * FROM ' + identifier(table) + (clauses.length ? ' WHERE ' + clauses.join(' AND ') : '') + ' ORDER BY id' + (take ? ' LIMIT ' + Number(take) : ''), values)).rows;
    return rows.map((row) => Object.fromEntries(Object.entries(row).filter(([k]) => !omit?.[k])));
  };
  const count = (table) => async (args) => (await find(table)({ where: args?.where })).length;
  const unique = (table) => async ({ where: filter }) => (await find(table)({ where: filter, take: 1 }))[0] ?? null;
  const insert = async (table, data) => {
    assert.ok(['audit_logs', 'audit_facts'].includes(table));
    const entries = Object.entries(data).filter(([, v]) => v !== undefined);
    return (await client.query('INSERT INTO ' + identifier(table) + '(' + entries.map(([k]) => identifier(k)).join(',') + ') VALUES (' + entries.map((_, i) => '$' + (i + 1)).join(',') + ') RETURNING *', entries.map(([, v]) => typeof v === 'bigint' ? v.toString() : v))).rows[0];
  };
  return {
    $queryRaw: async (...args) => { const q = sqlOf(args); return (await client.query(q.text, q.values)).rows; },
    $executeRaw: async (...args) => { const q = sqlOf(args); return (await client.query(q.text, q.values)).affectedRows; },
    $transaction: (fn) => client.transaction((tx) => fn(adapter(tx))),
    audit_logs: { create: async ({ data }) => { if (failAudit) throw new Error('synthetic audit unavailable'); return insert('audit_logs', data); } },
    audit_facts: {
      findFirst: async ({ where: filter }) => { const row = (await client.query('SELECT * FROM audit_facts WHERE tenant_id=$1 ORDER BY sequence DESC LIMIT 1', [filter.tenant_id])).rows[0]; return row ? { ...row, sequence: BigInt(row.sequence) } : null; },
      create: async ({ data }) => insert('audit_facts', data),
    },
    profiles: { findUnique: unique('profiles') },
    tenants: { findUnique: unique('tenants') },
    suppliers: { findMany: find('suppliers'), count: count('suppliers') },
    purchase_orders: { findMany: find('purchase_orders'), count: count('purchase_orders') },
    purchase_requisitions: { count: count('purchase_requisitions'), groupBy: async () => [] },
  };
}

const api = adapter(db);
const service = new ProcurementGovernanceService(api, approvers);
const readers = new FinanceProcurementService(api);
const scope = (...ids) => ({ tenantWide: false, organizationIds: ids });
const wide = { tenantWide: true, organizationIds: [] };
const who = (userId, tenantId = T, organizations = [O, O2]) => ({ tenantId, userId, scope: scope(...organizations) });
const drafter = who(DRAFTER), approver = who(APPROVER), xd = who(XD, T2, [OX]), xa = who(XA, T2, [OX]);
async function refusal(fn, code) { await assert.rejects(fn, (e) => { assert.equal(e.getResponse?.().code ?? e.getStatus?.(), code); return true; }); }
const supplierDraft = (actor, organization_id, content, over = {}) => service.draft(actor, { organization_id, kind: 'SUPPLIER', event_kind: 'PUBLISH', content, intent_id: randomUUID(), ...over });
const order = (supplier_id, po_number, lines, over = {}) => ({ po_number, supplier_id, order_date: today, lines, ...over });
const orderDraft = (actor, organization_id, content, over = {}) => service.draft(actor, { organization_id, kind: 'PURCHASE_ORDER', event_kind: 'PUBLISH', currency: 'KES', content, intent_id: randomUUID(), ...over });
const publish = (actor, draft, previous = null, over = {}) => service.publish(actor, draft.id, { intent_id: randomUUID(), expected_previous_id: previous, reason: 'synthetic reason', ...over });
const names = async (userScope = wide, user = DRAFTER) => (await readers.listSuppliers(user, userScope)).map((r) => r.name).sort();
const orders = async (userScope = wide, user = DRAFTER) => (await readers.listOrders(user, userScope)).map((r) => [r.po_number, r.total_amount, r.currency, r.status, r.suppliers?.name ?? null]).sort();
const tally = async (table) => (await db.query('SELECT count(*)::int AS n FROM ' + table)).rows[0].n;
const today = new Date().toISOString().slice(0, 10);
const later = () => new Date(Date.now() + 3_600_000).toISOString();

try {
  assert.deepEqual(failures, []);
  assert.deepEqual(compare(expectedColumns(readFileSync(resolve(root, 'backend/prisma/schema.prisma'), 'utf8')), await actualColumns(db)).mismatches, []);
  console.log('J109/J110 chain replay: PASS migrations=' + files.length + ' failures=0 schema_mismatches=0');
  for (const [id, slug] of [[T, 'proc-proof-one'], [T2, 'proc-proof-two']])
    await db.query('INSERT INTO tenants(id,name,type,slug,country_code,currency,timezone) VALUES ($1,$2,$3,$4,$5,$6,$7)', [id, 'Procurement proof', 'school', slug, 'KE', 'KES', 'UTC']);
  await db.transaction(async (tx) => {
    await tx.query('INSERT INTO organizations(id,tenant_id,name,type) VALUES ($1,$2,$3,$4)', [G, T, 'Group', 'group']);
    for (const [id, tenant, parent, name] of [[O, T, G, 'Leaf one'], [O2, T, G, 'Leaf two'], [OX, T2, null, 'Other tenant leaf']]) {
      await tx.query('INSERT INTO organizations(id,tenant_id,name,type,parent_organization_id) VALUES ($1,$2,$3,$4,$5)', [id, tenant, name, 'school', parent]);
      await tx.query('INSERT INTO schools(tenant_id,organization_id,name,type,level) VALUES ($1,$2,$3,$4,$5)', [tenant, id, name, 'k12', 'primary']);
    }
  });
  for (const [i, [id, tenant]] of [[DRAFTER, T], [APPROVER, T], [XD, T2], [XA, T2]].entries()) {
    await db.query('INSERT INTO auth.users(id) VALUES ($1)', [id]);
    await db.query('INSERT INTO public.users(id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING', [id, tenant, 'procurement-' + i + '@example.test', 'Synthetic', 'Principal']);
    await db.query('INSERT INTO public.profiles(id,tenant_id) VALUES ($1,$2) ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id', [id, tenant]);
  }
  const LEGACY_SUPPLIER = randomUUID(), LEGACY_OTHER = randomUUID();
  for (const [id, org, name] of [[LEGACY_SUPPLIER, O, 'Legacy supplier'], [LEGACY_OTHER, O2, 'Legacy sibling supplier']])
    await db.query('INSERT INTO suppliers(id,tenant_id,organization_id,name) VALUES ($1,$2,$3,$4)', [id, T, org, name]);
  await db.query('INSERT INTO purchase_orders(tenant_id,organization_id,po_number,supplier_id,total_amount,order_date) VALUES ($1,$2,$3,$4,$5,$6)', [T, O, 'PO-LEGACY', LEGACY_SUPPLIER, '10.00', today]);
  const heldBefore = JSON.stringify([(await db.query('SELECT * FROM suppliers ORDER BY id')).rows, (await db.query('SELECT * FROM purchase_orders ORDER BY id')).rows]);
  const before = { names: await names(), orders: await orders(), stats: await readers.stats(DRAFTER, wide) };
  assert.deepEqual(before.names, ['Legacy sibling supplier', 'Legacy supplier']);
  assert.equal(before.stats.suppliers, 2);

  // FR-031-AC-1: drafting needs no approver; publishing does.
  const acme = { name: 'Acme Stationers', contact_email: 'sales@example.test', tax_id: 'P051234567X' };
  const sd = await supplierDraft(drafter, O, acme);
  await refusal(() => publish(drafter, sd), 'FINANCE.PROCUREMENT.APPROVER_REQUIRED');
  named.add(O + ':' + DRAFTER);
  await refusal(() => publish(drafter, sd), 'FINANCE.PROCUREMENT.APPROVER_REQUIRED');
  named.delete(O + ':' + DRAFTER);
  named.delete(O + ':' + APPROVER);
  await assert.rejects(() => publish(approver, sd), (e) => e.getResponse().details.action === 'INVITE_AND_NAME_APPROVER');
  named.add(O + ':' + APPROVER);
  console.log('J110 approval: PASS drafter and unnamed person refused with the invite-and-name code');

  // FR-031-AC-2: closed field list.
  const count0 = await tally('finance_procurement_drafts');
  for (const extra of [{ bank_account: '0100200300' }, { notes: 'x' }, { payment_terms: 'x' }])
    await refusal(() => supplierDraft(drafter, O, { ...acme, ...extra }), 'FINANCE.PROCUREMENT.INVALID');
  assert.equal(await tally('finance_procurement_drafts'), count0);
  console.log('J110 closed fields: PASS bank, notes and terms keys refused with nothing stored');

  // FR-033-AC-1: a draft changes nothing; the published version does.
  assert.deepEqual(await names(), before.names);
  const sinput = { intent_id: randomUUID(), expected_previous_id: null, reason: 'synthetic reason' };
  const sv = await service.publish(approver, sd.id, sinput);
  assert.equal(families.at(-1), 'FINANCE_SUPPLIER');
  assert.deepEqual(await names(), ['Acme Stationers', ...before.names].sort());
  assert.equal((await readers.stats(DRAFTER, wide)).suppliers, 3);

  // FR-031-AC-3: replay once; changed intent and stale predecessor refused.
  assert.equal((await service.publish(approver, sd.id, sinput)).id, sv.id);
  await refusal(() => service.publish(approver, sd.id, { ...sinput, reason: 'changed' }), 'FINANCE.PROCUREMENT.VERSION_CONFLICT');
  const intent = randomUUID();
  const body = { organization_id: O, kind: 'SUPPLIER', event_kind: 'PUBLISH', content: { name: 'Replay Ltd' }, intent_id: intent };
  const first = await service.draft(drafter, body);
  assert.equal((await service.draft(drafter, body)).id, first.id);
  await refusal(() => service.draft(drafter, { ...body, content: { name: 'Other Ltd' } }), 'FINANCE.PROCUREMENT.VERSION_CONFLICT');
  await refusal(() => publish(approver, sd, sv.id), 'FINANCE.PROCUREMENT.VERSION_CONFLICT');
  const renamed = await supplierDraft(drafter, O, { name: 'Acme Holdings' }, { record_id: sv.record_id });
  await refusal(() => publish(approver, renamed, null), 'FINANCE.PROCUREMENT.VERSION_CONFLICT');
  console.log('J110 replay: PASS one effect per intent, changed intent and stale predecessor refused');

  // FR-033-AC-1: a newer version not yet in force is not used.
  const sv2 = await publish(approver, renamed, sv.id, { effective_from: later() });
  assert.equal(sv2.version, 2);
  assert.ok((await names()).includes('Acme Stationers'), 'AC3: version in force is missing');
  assert.ok(!(await names()).includes('Acme Holdings'), 'AC3: newest row used before it is in force');
  console.log('J110 in force: PASS draft and future-dated newer version change no answer');

  // FR-032-AC-1: the database computes the total; nothing is rounded.
  const lines = [{ description: 'Exercise books', quantity: '3', unit_price: '12.50' }, { description: 'Chalk', quantity: '7', unit_price: '0.01' }];
  const od = await orderDraft(drafter, O, order(sv.record_id, 'PO-1', lines));
  assert.equal(od.total_amount, '37.57');
  for (const bad of [[{ ...lines[0], unit_price: '1.005' }], [{ ...lines[0], unit_price: '0' }], [{ ...lines[0], quantity: '999999999', unit_price: '9999999999' }], [{ ...lines[0], quantity: 3 }]])
    await refusal(() => orderDraft(drafter, O, order(sv.record_id, 'PO-BAD', bad)), 'FINANCE.PROCUREMENT.INVALID');
  await assert.rejects(() => db.query("INSERT INTO finance_procurement_drafts(tenant_id,organization_id,kind,record_id,event_kind,content,currency,total_amount,created_by,intent_id,request_digest) VALUES ($1,$2,'PURCHASE_ORDER',$3,'PUBLISH',$4,'KES',1,$5,$6,'d')", [T, O, randomUUID(), JSON.stringify({ lines: [{ quantity: '1', unit_price: '1.005' }] }), DRAFTER, randomUUID()]), /not exact/);
  const forged = (await db.query("INSERT INTO finance_procurement_drafts(tenant_id,organization_id,kind,record_id,event_kind,content,currency,total_amount,created_by,intent_id,request_digest) VALUES ($1,$2,'PURCHASE_ORDER',$3,'PUBLISH',$4,'KES',999,$5,$6,'d') RETURNING total_amount::text AS t", [T, O, randomUUID(), JSON.stringify({ po_number: 'PO-RAW', lines: [{ quantity: '2', unit_price: '0.10' }] }), DRAFTER, randomUUID()])).rows[0];
  assert.equal(forged.t, '0.20');
  console.log('J109 total: PASS database sum 37.57, forged total replaced, inexact and oversize refused');

  // FR-032-AC-2 and FR-033: publication and readers.
  assert.deepEqual(await orders(), before.orders);
  const ov = await publish(approver, od);
  assert.equal(families.at(-1), 'FINANCE_PURCHASE_ORDER');
  assert.deepEqual(await orders(), [...before.orders, ['PO-1', '37.57', 'KES', 'approved', 'Acme Stationers']].sort());
  const taken = await orderDraft(drafter, O, order(sv.record_id, 'PO-1', lines));
  await refusal(() => publish(approver, taken), 'FINANCE.PROCUREMENT.ORDER_NUMBER_TAKEN');
  const legacyNumber = await orderDraft(drafter, O, order(sv.record_id, 'PO-LEGACY', lines));
  await refusal(() => publish(approver, legacyNumber), 'FINANCE.PROCUREMENT.ORDER_NUMBER_TAKEN');
  const unpublished = await supplierDraft(drafter, O, { name: 'Never published' });
  const noSupplier = await orderDraft(drafter, O, order(unpublished.record_id, 'PO-2', lines));
  await refusal(() => publish(approver, noSupplier), 'FINANCE.PROCUREMENT.SUPPLIER_NOT_IN_FORCE');
  const onLegacy = await orderDraft(drafter, O, order(LEGACY_SUPPLIER, 'PO-3', [{ ...lines[0], unit_price: '12' }]), { currency: 'UGX' });
  await publish(approver, onLegacy);
  assert.ok((await orders()).some((r) => r[0] === 'PO-3' && r[2] === 'UGX' && r[4] === 'Legacy supplier'));
  console.log('J109 publish: PASS supplier in force required, order number unique against both stores');

  // FR-033-AC-3: each currency separately, exact.
  const spend = (await readers.stats(DRAFTER, wide));
  assert.deepEqual(spend.monthlySpendByCurrency, [{ currency: 'KES', amount: '47.57' }, { currency: 'UGX', amount: '36.00' }]);
  assert.equal(spend.activePOs, before.stats.activePOs + 2);
  console.log('J109 spend: PASS KES 47.57 and UGX 36.00 kept apart, active orders counted');

  // FR-032-AC-3: supersede keeps the number; cancel is terminal.
  const renumber = await orderDraft(drafter, O, order(sv.record_id, 'PO-9', lines), { record_id: ov.record_id }).then(() => null, (e) => e.getResponse().code);
  assert.equal(renumber, 'FINANCE.PROCUREMENT.VERSION_CONFLICT');
  const od2 = await orderDraft(drafter, O, order(sv.record_id, 'PO-1', [lines[0]]), { record_id: ov.record_id });
  await refusal(() => publish(approver, od2, null), 'FINANCE.PROCUREMENT.VERSION_CONFLICT');
  const ov2 = await publish(approver, od2, ov.id);
  assert.ok((await orders()).some((r) => r[0] === 'PO-1' && r[1] === '37.50'));
  assert.equal((await orders()).filter((r) => r[0] === 'PO-1').length, 1);
  assert.equal((await db.query('SELECT total_amount::text AS t FROM finance_procurement_versions WHERE id=$1', [ov.id])).rows[0].t, '37.57');
  const late = await orderDraft(drafter, O, order(sv.record_id, 'PO-1', lines), { record_id: ov.record_id });
  const cancel = await service.draft(drafter, { organization_id: O, kind: 'PURCHASE_ORDER', event_kind: 'WITHDRAW', record_id: ov.record_id, intent_id: randomUUID() });
  const ov3 = await publish(approver, cancel, ov2.id);
  assert.ok(!(await orders()).some((r) => r[0] === 'PO-1'));
  await refusal(() => publish(approver, late, ov3.id), 'FINANCE.PROCUREMENT.VERSION_CONFLICT');
  await refusal(() => orderDraft(drafter, O, order(sv.record_id, 'PO-1', lines), { record_id: ov.record_id }), 'FINANCE.PROCUREMENT.VERSION_CONFLICT');
  console.log('J109 lifecycle: PASS superseded and cancelled by new versions, cancelled order terminal');

  // FR-033-AC-2: school and tenant isolation, one predicate at a time.
  const sibling = await publish(approver, await supplierDraft(drafter, O2, { name: 'Sibling supplier' }));
  const foreign = await publish(xa, await supplierDraft(xd, OX, { name: 'Foreign supplier' }));
  const siblingOrder = await publish(approver, await orderDraft(drafter, O2, order(sibling.record_id, 'PO-S', [lines[0]])));
  const foreignOrder = await publish(xa, await orderDraft(xd, OX, order(foreign.record_id, 'PO-1', [lines[0]])));
  assert.ok(foreignOrder.id && siblingOrder.id);
  assert.ok(!(await names()).includes('Foreign supplier'), 'AC4: another tenant supplier visible');
  assert.ok((await names()).includes('Sibling supplier'));
  assert.ok(!(await names(scope(O))).includes('Sibling supplier'), 'AC4: another school supplier visible');
  assert.ok(!(await orders(scope(O))).some((r) => r[0] === 'PO-S'));
  assert.equal((await readers.stats(DRAFTER, scope(O))).suppliers, 2);
  assert.equal((await readers.stats(DRAFTER, scope(O2))).suppliers, 2);
  assert.deepEqual((await readers.stats(DRAFTER, scope(O2))).monthlySpendByCurrency, [{ currency: 'KES', amount: '37.50' }]);
  assert.deepEqual(await names(wide, XD), ['Foreign supplier']);
  const onlyO = who(DRAFTER, T, [O]);
  await refusal(() => supplierDraft(onlyO, O2, { name: 'Out of scope' }), 'OPERATION.NOT_PERMITTED');
  await refusal(() => supplierDraft(who(DRAFTER, T, [OX]), OX, { name: 'Foreign school' }), 404);
  await refusal(() => supplierDraft(drafter, O, { name: 'Steal sibling' }, { record_id: sibling.record_id }), 404);
  await refusal(() => supplierDraft(drafter, O, { name: 'Steal foreign' }, { record_id: foreign.record_id }), 404);
  const pending = await supplierDraft(drafter, O2, { name: 'Pending sibling' });
  await refusal(() => publish(who(APPROVER, T, [O]), pending), 404);
  const foreignPending = await supplierDraft(xd, OX, { name: 'Pending foreign' });
  await refusal(() => publish({ tenantId: T, userId: APPROVER, scope: wide }, foreignPending), 404);
  const crossSchool = await orderDraft(drafter, O, order(sibling.record_id, 'PO-X', lines));
  await refusal(() => publish(approver, crossSchool), 'FINANCE.PROCUREMENT.SUPPLIER_NOT_IN_FORCE');
  const crossTenant = await orderDraft(drafter, O, order(foreign.record_id, 'PO-Y', lines));
  await refusal(() => publish(approver, crossTenant), 'FINANCE.PROCUREMENT.SUPPLIER_NOT_IN_FORCE');
  const crossLegacy = await orderDraft(drafter, O, order(LEGACY_OTHER, 'PO-Z', lines));
  await refusal(() => publish(approver, crossLegacy), 'FINANCE.PROCUREMENT.SUPPLIER_NOT_IN_FORCE');
  const mine = (await service.listDrafts(who(DRAFTER, T, [O]), {})).data;
  assert.ok(mine.length && mine.every((d) => d.organization_id === O));
  assert.ok((await service.listDrafts(xd, {})).data.every((d) => d.organization_id === OX));
  const shared = randomUUID();
  const mineFirst = await supplierDraft(drafter, O, { name: 'Same intent' }, { intent_id: shared });
  const theirs = await supplierDraft(drafter, O2, { name: 'Same intent' }, { intent_id: shared });
  assert.notEqual(theirs.id, mineFirst.id);
  assert.equal(theirs.organization_id, O2);
  const paged = [];
  let after;
  do {
    const page = await service.listDrafts(who(DRAFTER, T, [O]), { limit: 1, after });
    assert.equal(page.data.length, 1);
    paged.push(page.data[0]);
    after = page.meta.nextCursor ?? undefined;
  } while (after);
  const inO = (await db.query('SELECT d.id FROM finance_procurement_drafts d WHERE d.organization_id=$1 AND NOT EXISTS (SELECT 1 FROM finance_procurement_versions v WHERE v.draft_id=d.id) ORDER BY d.created_at DESC, d.id DESC', [O])).rows.map((r) => r.id);
  assert.ok(inO.length > 2);
  assert.deepEqual(paged.map((d) => d.id), inO);
  console.log('J109/J110 isolation: PASS readers, drafts, publication and supplier references stay inside tenant and school');

  // FR-031: withdrawal and a reference to a withdrawn supplier.
  const gone = await service.draft(drafter, { organization_id: O2, kind: 'SUPPLIER', event_kind: 'WITHDRAW', record_id: sibling.record_id, intent_id: randomUUID() });
  await publish(approver, gone, sibling.id);
  assert.ok(!(await names()).includes('Sibling supplier'));
  const afterGone = await orderDraft(drafter, O2, order(sibling.record_id, 'PO-W', lines));
  await refusal(() => publish(approver, afterGone), 'FINANCE.PROCUREMENT.SUPPLIER_NOT_IN_FORCE');
  console.log('J110 withdrawal: PASS withdrawn supplier leaves the list and cannot be ordered from');

  // FR-031-AC-4: history, client roles and audit.
  for (const table of ['finance_procurement_drafts', 'finance_procurement_versions'])
    for (const sql of ['UPDATE ' + table + ' SET content=content', 'DELETE FROM ' + table, 'TRUNCATE ' + table + ' CASCADE'])
      await assert.rejects(() => db.exec(sql), /append-only/);
  const truncateGuards=(await db.query("SELECT c.relname FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE NOT t.tgisinternal AND (t.tgtype & 32) > 0 AND c.relname IN ('finance_procurement_drafts','finance_procurement_versions') ORDER BY c.relname")).rows.map((r)=>r.relname);
  assert.deepEqual(truncateGuards,['finance_procurement_drafts','finance_procurement_versions']);
  const security = (await db.query("SELECT relrowsecurity, has_table_privilege('authenticated', oid, 'SELECT') AS a, has_table_privilege('anon', oid, 'INSERT') AS b FROM pg_class WHERE relname IN ('finance_procurement_drafts','finance_procurement_versions')")).rows;
  assert.equal(security.length, 2);
  assert.ok(security.every((r) => r.relrowsecurity && !r.a && !r.b));
  const atomic = await supplierDraft(drafter, O, { name: 'Atomic' });
  const [d0, v0] = [await tally('finance_procurement_drafts'), await tally('finance_procurement_versions')];
  failAudit = true;
  await assert.rejects(() => publish(approver, atomic));
  await assert.rejects(() => supplierDraft(drafter, O, { name: 'Atomic two' }));
  failAudit = false;
  assert.deepEqual([await tally('finance_procurement_drafts'), await tally('finance_procurement_versions')], [d0, v0]);
  await assert.rejects(() => db.query("INSERT INTO finance_procurement_versions(tenant_id,organization_id,draft_id,version,effective_from,created_by,reason,intent_id,request_digest) VALUES ($1,$2,$3,1,now(),$4,'r',$5,'d')", [T, O, atomic.id, DRAFTER, randomUUID()]), /check constraint/);
  assert.equal(JSON.stringify([(await db.query('SELECT * FROM suppliers ORDER BY id')).rows, (await db.query('SELECT * FROM purchase_orders ORDER BY id')).rows]), heldBefore);
  // FR-031/FR-032: a supplier not yet in force, or held as inactive, cannot be
  // ordered from; a school that is not a live school publishes nothing.
  const soon = await publish(approver, await supplierDraft(drafter, O, { name: 'Not yet' }), null, { effective_from: later() });
  const early = await orderDraft(drafter, O, order(soon.record_id, 'PO-EARLY', lines));
  await refusal(() => publish(approver, early), 'FINANCE.PROCUREMENT.SUPPLIER_NOT_IN_FORCE');
  const INACTIVE = randomUUID();
  await db.query('INSERT INTO suppliers(id,tenant_id,organization_id,name,is_active) VALUES ($1,$2,$3,$4,false)', [INACTIVE, T, O, 'Inactive held supplier']);
  const onInactive = await orderDraft(drafter, O, order(INACTIVE, 'PO-INACTIVE', lines));
  await refusal(() => publish(approver, onInactive), 'FINANCE.PROCUREMENT.SUPPLIER_NOT_IN_FORCE');
  await db.query('DELETE FROM suppliers WHERE id=$1', [INACTIVE]);
  const held = await supplierDraft(drafter, O, { name: 'Held back' });
  for (const [change, undo] of [["is_active=false", "is_active=true"], ["archived_at=now()", "archived_at=NULL"]]) {
    await db.query('UPDATE organizations SET ' + change + ' WHERE id=$1', [O]);
    await refusal(() => publish(approver, held), 404);
    await refusal(() => supplierDraft(drafter, O, { name: 'No live school' }), 404);
    await db.query('UPDATE organizations SET ' + undo + ' WHERE id=$1', [O]);
  }
  await refusal(() => supplierDraft(who(DRAFTER, T, [G]), G, { name: 'A group is not a school' }), 404);
  console.log('J109/J110 live school: PASS future and inactive suppliers and a school not live are refused');

  // FR-033-AC-2: a page cursor is resolved inside the tenant.
  const foreignCursor = (await db.query('SELECT id, created_at FROM finance_procurement_drafts WHERE organization_id=$1 ORDER BY created_at DESC LIMIT 1', [OX])).rows[0];
  const ahead = encodeCreatedAtCursor({ id: foreignCursor.id, created_at: foreignCursor.created_at });
  assert.deepEqual((await service.listDrafts(drafter, { after: ahead })).data, []);
  console.log('J109/J110 cursor: PASS a foreign tenant cursor resolves to nothing');

  // FR-032: an order number lost to a concurrent school is answered as taken,
  // and a withdrawn supplier still names its order.
  const taken2 = await orderDraft(drafter, O, order(sv.record_id, 'PO-S', lines));
  const check = store.orderNumberTaken;
  store.orderNumberTaken = async () => false;
  await refusal(() => publish(approver, taken2), 'FINANCE.PROCUREMENT.ORDER_NUMBER_TAKEN');
  store.orderNumberTaken = check;
  assert.ok((await orders()).some((r) => r[0] === 'PO-S' && r[4] === 'Sibling supplier'));
  console.log('J109 race: PASS the index answers as taken; a withdrawn supplier still names its order');

  // The only defence against concurrent duplicates is the database: one
  // violating row per constraint.
  const version = async (over) => {
    const source = { tenant_id: T, organization_id: O, draft_id: (await supplierDraft(drafter, O, { name: 'Constraint ' + randomUUID() })).id, version: 2, supersedes_id: randomUUID(), effective_from: new Date(), created_by: APPROVER, reason: 'r', intent_id: randomUUID(), request_digest: 'd', ...over };
    const keys = Object.keys(source);
    return db.query('INSERT INTO finance_procurement_versions(' + keys.join(',') + ') VALUES (' + keys.map((_, i) => '$' + (i + 1)).join(',') + ')', Object.values(source));
  };
  const violates = (run, constraint) => assert.rejects(run, (e) => { assert.ok(String(e.message).includes('"' + constraint + '"'), e.message); return true; });
  const amend = async (record_id) => (await supplierDraft(drafter, O, { name: 'Amend ' + randomUUID() }, { record_id })).id;
  await violates(async () => version({ draft_id: await amend(sv.record_id), version: 1, supersedes_id: null }), 'finance_procurement_versions_tenant_id_organization_id_reco_key');
  await violates(() => version({ draft_id: sv.draft_id, version: 50, supersedes_id: foreignOrder.id }), 'finance_procurement_versions_draft_id_key');
  await violates(async () => version({ draft_id: await amend(sv.record_id), version: 9, supersedes_id: sv.id }), 'finance_procurement_versions_supersedes_id_key');
  await violates(() => version({ intent_id: sinput.intent_id }), 'finance_procurement_versions_tenant_id_organization_id_crea_key');
  const again = await orderDraft(drafter, O, order(sv.record_id, 'PO-3', lines));
  await violates(() => version({ draft_id: again.id, version: 1, supersedes_id: null }), 'finance_procurement_order_number_key');
  await violates(() => version({ supersedes_id: null }), 'finance_procurement_versions_check1');
  await violates(async () => db.query('INSERT INTO finance_procurement_drafts(tenant_id,organization_id,kind,record_id,event_kind,content,created_by,intent_id,request_digest) SELECT tenant_id,organization_id,kind,record_id,event_kind,content,created_by,intent_id,request_digest FROM finance_procurement_drafts WHERE id=$1', [sv.draft_id]), 'finance_procurement_drafts_tenant_id_organization_id_create_key');
  console.log('J109/J110 constraints: PASS one violating row per constraint is refused');

  await db.exec('DROP TABLE finance_procurement_versions CASCADE');
  assert.deepEqual({ names: await names(), orders: await orders() }, { names: before.names, orders: before.orders });
  assert.equal((await readers.stats(DRAFTER, wide)).suppliers, before.stats.suppliers);
  console.log('J109/J110 history: PASS append-only, client roles granted nothing, audit failure stores nothing, held rows unchanged, unapplied table reads as before');
} finally { await db.close(); }
`;

it('J109/J110 replay the chain and exercise the governed procurement lifecycle and readers', () => {
  const root = resolve(__dirname, '../../..');
  const output = execFileSync(
    process.execPath,
    ['--input-type=module', '--eval', proof],
    {
      cwd: root,
      env: {
        ...process.env,
        DOTENV_CONFIG_PATH: '/dev/null',
        TS_NODE_PROJECT: resolve(root, 'backend/tsconfig.json'),
      },
      encoding: 'utf8',
      timeout: 180_000,
      maxBuffer: 4 * 1024 * 1024,
    },
  );
  process.stdout.write(output);
  for (const step of ['live school', 'cursor', 'constraints', 'history'])
    expect(output).toContain('J109/J110 ' + step + ': PASS');
  expect(output).toContain('J109 race: PASS');
}, 190_000);
