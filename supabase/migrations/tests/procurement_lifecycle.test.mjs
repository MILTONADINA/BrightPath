import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

// FR-031.a: real PostgreSQL transaction boundaries and the service-role grants.
test('J109/J110 scoped publication, frozen lines, numbering, delivery and cancellation', async (t) => {
  const { db, failures } = await replayChain(fileURLToPath(new URL('..', import.meta.url)));
  t.after(() => db.close());
  assert.deepEqual(failures.filter(f => f.file.includes('procurement')), []);
  const id = n => `'00000000-0000-4000-8000-${String(n).padStart(12, '0')}'`;
  const [tenant, school, maker, reviewer, receiver, shop, proposal, published] = Array.from({ length: 8 }, (_, i) => id(i + 1));
  const scope = `${tenant},${school}`;
  const sql = text => db.exec(text);
  await sql(`INSERT INTO tenants(id,name,type,slug,country_code) VALUES (${tenant},'Fixture','school','purchase-fixture','KE');
    BEGIN;
    INSERT INTO organizations(id,tenant_id,name,type,is_active) VALUES (${school},${tenant},'Fixture','school',true);
    INSERT INTO schools(tenant_id,organization_id,name,type,level) VALUES (${scope},'Fixture','k12','secondary');
    COMMIT; SET ROLE service_role;
    INSERT INTO suppliers(tenant_id,organization_id,id,name,tax_id,is_active,revision) VALUES (${scope},${shop},'Shop','T-1',false,1);
    INSERT INTO procurement_supplier_events(tenant_id,organization_id,supplier_id,revision,action,name,tax_id,actor_id,intent_id,reason)
    VALUES (${scope},${shop},1,'CREATE','Shop','T-1',${maker},gen_random_uuid(),'Quote');`);
  await assert.rejects(sql(`INSERT INTO suppliers(tenant_id,organization_id,name,tax_id,is_active,revision) VALUES (${scope},'Other','t-1',false,1)`), /unique|duplicate/i);
  await sql(`INSERT INTO procurement_supplier_events(tenant_id,organization_id,supplier_id,revision,action,actor_id,intent_id,reason)
    VALUES (${scope},${shop},2,'APPROVE',${reviewer},gen_random_uuid(),'Checked');
    UPDATE suppliers SET revision=2,approved_revision=1,is_active=true WHERE id=${shop};
    INSERT INTO procurement_currencies(tenant_id,organization_id,id,currency,actor_id,intent_id,reason,proposal_id) VALUES
    (${scope},${proposal},'KWD',${maker},gen_random_uuid(),'Source',NULL),
    (${scope},${published},'KWD',${reviewer},gen_random_uuid(),'Checked',${proposal});`);
  for (const n of [1, 2, 3, 4]) {
    const request = id(n + 10);
    const order = id(n + 20);
    const line = position => `INSERT INTO procurement_lines(tenant_id,organization_id,request_id,position,supplier_id,supplier_name,description,quantity,amount,currency)
      VALUES (${scope},${request},${position},${shop},'Shop','Paper',3,1.234,'KWD')`;
    const decide = (action, actor, target = 'NULL') => `INSERT INTO procurement_decisions(tenant_id,organization_id,request_id,requester_id,action,actor_id,reason,intent_id,order_id)
      VALUES (${scope},${request},${maker},'${action}',${actor},'Checked',gen_random_uuid(),${target})`;
    await sql(`INSERT INTO procurement_requests(tenant_id,organization_id,id,requester_id,currency,purchasing_policy_id,intent_id)
      VALUES (${scope},${request},${maker},'KWD',${published},gen_random_uuid()); ${line(0)}`);
    await assert.rejects(sql(decide('RECEIVE', receiver)));
    if (n > 2) {
      await sql(n === 3 ? decide('REJECT', reviewer) : decide('WITHDRAW', maker));
      await assert.rejects(sql(decide('APPROVE', reviewer)));
      continue;
    }
    const issue = number => `INSERT INTO procurement_orders(tenant_id,organization_id,id,request_id,supplier_id,supplier_name,issuer_id,currency,total,number)
      VALUES (${scope},${order},${request},${shop},'Shop',${maker},'KWD',3.702,${number})`;
    await assert.rejects(sql(issue(n)));
    await sql(decide('APPROVE', reviewer));
    await assert.rejects(sql(line(1)));
    await assert.rejects(sql(issue(n + 1)));
    await sql(`${issue(n)}; ${decide('ISSUE', maker, order)}`);
    await assert.rejects(sql(issue(n)));
    await assert.rejects(sql(decide('RECEIVE', maker, order)));
    if (n === 1) {
      await sql(decide('RECEIVE', receiver, order));
      await assert.rejects(sql(decide('CANCEL_REQUEST', maker, order)));
    } else {
      await sql(decide('CANCEL_REQUEST', maker, order));
      await assert.rejects(sql(decide('CANCEL', maker, order)));
      await sql(decide('CANCEL', reviewer, order));
      await assert.rejects(sql(decide('RECEIVE', receiver, order)));
    }
  }
  await sql(`UPDATE suppliers SET is_active=false,ended_at=now() WHERE id=${shop}`);
  assert.deepEqual((await db.query('SELECT number,total,supplier_name FROM procurement_orders ORDER BY number')).rows,
    [1, 2].map(number => ({ number, total: '3.7020', supplier_name: 'Shop' })));
  await assert.rejects(sql('UPDATE procurement_orders SET total=0'));
});
