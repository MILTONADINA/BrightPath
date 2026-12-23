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
const { FinanceGovernanceService } = require(resolve(root, 'backend/src/finance/finance-governance.service.ts'));
const { governedPublicationCurrent, requireGovernanceGrant } = require(resolve(root, 'backend/src/finance/finance-governance-store.helper.ts'));
const { loadExactDecisions } = require(resolve(root, 'backend/src/finance/provider-operation-store.helper.ts'));
const { gatewayOperationAdmissionStatus } = require(resolve(root, 'backend/src/finance/gateway-operation-admission-status.helper.ts'));
const { replayChain, compare, expectedColumns, actualColumns } = await import(pathToFileURL(resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs')).href);
const { readFileSync } = await import('node:fs');
const { db, files, failures } = await replayChain(resolve(root, 'supabase/migrations'));
const T = randomUUID(), O = randomUUID(), U = randomUUID(), A = randomUUID(), ADMIN = randomUUID(), OTHER = randomUUID();
const now = new Date();
const to = new Date(now.getTime() + 86400000);
const actor = (userId) => ({ tenantId:T, organizationId:O, userId, mfaVerified:true, impersonated:false });
const fund = { purpose_ref:'school-purpose-1', currency:'KES', custody_ref:'school-custody-1', retirement_rule_ref:'school-retirement-1' };
const provider = { operation:'PROMPT', provider:'stripe', product_version:'school-version-1', account_ref:'school-account-1', environment:'SANDBOX', country:'KE', currency:'KES', custody_ref:'school-custody-2', retirement_rule_ref:'school-retirement-2', evidence_state:'CLEAR' };
let failAudit = false;
function sqlOf(args) { return Array.isArray(args[0]) ? Prisma.sql(args[0], ...args.slice(1)) : args[0]; }
const identifier = (name) => { assert.match(name, /^[a-z_]+$/); return '"' + name + '"'; };
function adapter(client) {
  const api = {
    $queryRaw: async (...args) => { const q=sqlOf(args); return (await client.query(q.text,q.values)).rows; },
    $executeRaw: async (...args) => { const q=sqlOf(args); try { return (await client.query(q.text,q.values)).affectedRows; } catch(e) { console.error(e.stack); throw e; } },
    $transaction: (fn) => client.transaction((tx) => fn(adapter(tx))),
    audit_logs: { create: async ({data}) => { if(failAudit) throw new Error('synthetic audit unavailable'); return insert('audit_logs',data); } },
    audit_facts: {
      findFirst: async ({where}) => { const row=(await client.query('SELECT * FROM audit_facts WHERE tenant_id=$1 ORDER BY sequence DESC LIMIT 1',[where.tenant_id])).rows[0]; return row ? {...row,sequence:BigInt(row.sequence)} : null; },
      create: async ({data}) => insert('audit_facts',data),
    },
    provider_operation_decisions: {
      findMany: async ({where,select,take}) => {
        assert.equal(where.tenant_id,T);
        const rows=(await client.query('SELECT * FROM provider_operation_decisions WHERE tenant_id=$1 AND family=$2 ORDER BY valid_from DESC,id LIMIT $3',[where.tenant_id,where.family,take])).rows;
        return rows.filter(r => (!where.organization_id || r.organization_id===where.organization_id) &&
          (typeof where.operation==='string' ? r.operation===where.operation : where.operation.in.includes(r.operation)) &&
          (!where.provider || r.provider===where.provider) && (!where.valid_to || r.valid_to>where.valid_to.gt));
      },
    },
  };
  async function insert(table,data) {
    assert.ok(['audit_logs','audit_facts'].includes(table));
    const entries=Object.entries(data).filter(([,v])=>v!==undefined);
    const columns=entries.map(([k])=>identifier(k)).join(',');
    const values=entries.map(([,v])=> typeof v==='bigint' ? v.toString() : v);
    return (await client.query('INSERT INTO '+identifier(table)+'('+columns+') VALUES ('+entries.map((_,i)=>'$'+(i+1)).join(',')+') RETURNING *',values)).rows[0];
  }
  return api;
}
const api=adapter(db);
const service=new FinanceGovernanceService(api);
const publication=(draft,over={})=>({ intent_id:randomUUID(),draft_id:draft.id,expected_previous_id:null,event_kind:'PUBLISH',effective_from:now.toISOString(),effective_to:to.toISOString(),reason:'school-reason-1',evidence_ref:'school-evidence-1',provenance_ref:'school-provenance-1',...over });
const draft=(family,subject_ref,content,user=U)=>service.draft(actor(user),{family,subject_ref,content,intent_id:randomUUID()},now);
async function refusal(fn,code) { await assert.rejects(fn,e=>e.getResponse?.().code===code); }
async function grant(principal,operations,role=null,issuer=ADMIN) {
  const id=randomUUID();
  await db.query('INSERT INTO access_grants(id,tenant_id,organization_id,scope_kind,principal_id,operations,status,effective_from,granted_by,intent_id,request_digest,grant_key,role) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)',[id,T,O,'SCHOOL',principal,operations,'ACTIVE',new Date(now.getTime()-1000),issuer,randomUUID(),'digest-0001','grant-'+operations.join('-').slice(0,45),role]);
  return id;
}
try {
  assert.deepEqual(failures,[]);
  const comparison=compare(expectedColumns(readFileSync(resolve(root,'backend/prisma/schema.prisma'),'utf8')),await actualColumns(db));
  assert.deepEqual(comparison.mismatches,[]);
  console.log('J175/J196 chain replay: PASS migrations='+files.length+' failures=0 schema_mismatches=0');
  await db.query('INSERT INTO tenants(id,name,type,slug,country_code,currency,timezone) VALUES ($1,$2,$3,$4,$5,$6,$7)',[T,'Governance proof','school','finance-governance-proof','KE','KES','Africa/Nairobi']);
  await db.transaction(async tx=>{
    await tx.query('INSERT INTO organizations(id,tenant_id,name,type) VALUES ($1,$2,$3,$4)',[O,T,'Governance leaf','school']);
    await tx.query('INSERT INTO schools(tenant_id,organization_id,name,type,level) VALUES ($1,$2,$3,$4,$5)',[T,O,'Governance leaf','k12','primary']);
  });
  for(const [i,id] of [U,A,ADMIN,OTHER].entries()) {
    await db.query('INSERT INTO auth.users(id) VALUES ($1)',[id]);
    await db.query('INSERT INTO public.users(id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING',[id,T,'governance-'+i+'@example.test','Synthetic','Principal']);
  }
  await grant(ADMIN,['BP-GRANT-ISSUE-001'],'school_administrator',OTHER);
  const families=['fund_policy','provider_policy','fund','provider'];
  await grant(U,families.flatMap(f=>['finance.governance.'+f+'.draft','finance.governance.'+f+'.publish']));
  const approverGrant=await grant(A,families.map(f=>'finance.governance.'+f+'.publish'));
  await refusal(()=>draft('FUND','fund-1',fund,OTHER),'OPERATION.NOT_PERMITTED');
  await refusal(()=>draft('FUND','fund-1',fund,ADMIN),'OPERATION.NOT_PERMITTED');
  await refusal(()=>requireGovernanceGrant(api,{...actor(A),organizationId:OTHER},'FUND','publish',now),'OPERATION.NOT_PERMITTED');
  await refusal(()=>requireGovernanceGrant(api,{...actor(A),tenantId:OTHER},'FUND','publish',now),'OPERATION.NOT_PERMITTED');
  const fd=await draft('FUND','fund-1',fund);
  await refusal(()=>service.publish(actor(U),publication(fd),now),'FINANCE.SEPARATION_OF_DUTIES');
  await refusal(()=>service.publish(actor(A),publication(fd),now),'FINANCE.GOVERNANCE.NOT_AVAILABLE');
  console.log('J175/J196 authorization: PASS missing grant, sibling school, foreign tenant, self approval and missing policy refused');
  const fpd=await draft('FUND_POLICY','policy',{rules:[fund]});
  const fpinput=publication(fpd);
  const fp=await service.publish(actor(A),fpinput,now);
  assert.equal((await service.publish(actor(A),fpinput,new Date(now.getTime()+1000))).id,fp.id);
  await refusal(()=>service.publish(actor(A),{...fpinput,reason:'changed'},now),'FINANCE.GOVERNANCE.VERSION_CONFLICT');
  const fv=await service.publish(actor(A),publication(fd),now);
  const stored=(await db.query('SELECT * FROM restricted_funds WHERE id=$1',[fv.fund_id])).rows[0];
  assert.equal(stored.purpose_ref,fund.purpose_ref); assert.equal(stored.currency,'KES');
  assert.equal(stored.governance_version_id,fv.id); assert.equal(fv.policy_version_id,fp.id);
  assert.equal(await governedPublicationCurrent(api,T,O,fv.id,now),true);
  const nextPolicyDraft=await draft('FUND_POLICY','policy',{rules:[{...fund,purpose_ref:'school-purpose-2'}]});
  const fp2=await service.publish(actor(A),publication(nextPolicyDraft,{expected_previous_id:fp.id}),now);
  assert.equal(fp2.supersedes_id,fp.id);
  assert.equal(await governedPublicationCurrent(api,T,O,fv.id,now),true);
  await refusal(()=>service.publish(actor(A),publication(fd,{expected_previous_id:fv.id}),now),'FINANCE.GOVERNANCE.NOT_AVAILABLE');
  const retirement=await service.publish(actor(A),publication(fd,{expected_previous_id:fv.id,event_kind:'RETIRE'}),now);
  assert.equal(retirement.policy_version_id,fp.id);
  assert.equal(await governedPublicationCurrent(api,T,O,fv.id,now),false);
  assert.equal((await db.query('SELECT status FROM restricted_funds WHERE id=$1',[fv.fund_id])).rows[0].status,'ACTIVE');
  console.log('J175 fund lifecycle: PASS real publication, pinned policy N, append-only retirement, preserved original purpose and replay conflict');
  const unknown={...provider,evidence_state:'UNKNOWN'};
  const ppd=await draft('PROVIDER_POLICY','policy',{rules:[provider,unknown]});
  const pp=await service.publish(actor(A),publication(ppd),now);
  const pd=await draft('PROVIDER','provider-1',provider);
  const pv=await service.publish(actor(A),publication(pd),now);
  assert.equal(pv.policy_version_id,pp.id);
  const decision=(await db.query('SELECT * FROM provider_operation_decisions WHERE id=$1',[pv.provider_decision_id])).rows[0];
  assert.equal(decision.account_ref,provider.account_ref); assert.equal(decision.operation,'PROMPT');
  assert.equal((await loadExactDecisions(api,T,O,'MONEY','PROMPT')).length,1);
  assert.equal((await gatewayOperationAdmissionStatus(api,T,'stripe',now)).PROMPT.admitted,true);
  const ud=await draft('PROVIDER','provider-unknown',unknown);
  const uv=await service.publish(actor(A),publication(ud),now);
  assert.equal(uv.provider_decision_id,null);
  assert.equal(await governedPublicationCurrent(api,T,O,uv.id,now),false);
  await service.publish(actor(A),publication(pd,{event_kind:'RETIRE',expected_previous_id:pv.id}),now);
  assert.equal((await loadExactDecisions(api,T,O,'MONEY','PROMPT')).length,0);
  assert.equal((await gatewayOperationAdmissionStatus(api,T,'stripe',now)).PROMPT.admitted,false);
  console.log('J196 provider lifecycle: PASS exact MONEY decision, UNKNOWN never admitted, retirement removed admission in both finance readers');
  for (const table of ['finance_governance_drafts','finance_governance_versions']) {
    for(const sql of ['UPDATE '+table+' SET content=content','DELETE FROM '+table,'TRUNCATE '+table+' CASCADE']) {
      await assert.rejects(()=>db.exec(sql),/append-only/);
    }
  }
  const truncateGuards=(await db.query("SELECT c.relname FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE NOT t.tgisinternal AND (t.tgtype & 32) > 0 AND c.relname IN ('finance_governance_drafts','finance_governance_versions') ORDER BY c.relname")).rows.map((r)=>r.relname);
  assert.deepEqual(truncateGuards,['finance_governance_drafts','finance_governance_versions']);
  // The database is the only defence against two concurrent publications.
  const columns='tenant_id,organization_id,family,subject_ref,version,draft_id,policy_version_id,supersedes_id,event_kind,content,effective_from,effective_to,created_by,reason,evidence_ref,provenance_ref,intent_id,request_digest'.split(',');
  const clone=(over)=>{
    const keys=Object.keys(over);
    return db.query('INSERT INTO finance_governance_versions(id,'+columns.join(',')+') SELECT gen_random_uuid(),'+columns.map(c=>keys.includes(c)?'$'+(keys.indexOf(c)+2):c).join(',')+' FROM finance_governance_versions WHERE id=$1',[fv.id,...Object.values(over)]);
  };
  const violates=(run,constraint)=>assert.rejects(run,e=>{ assert.ok(String(e.message).includes('"'+constraint+'"'),e.message); return true; });
  await violates(()=>clone({intent_id:randomUUID()}),'finance_governance_versions_tenant_id_organization_id_famil_key');
  await violates(()=>clone({intent_id:randomUUID(),version:99,supersedes_id:fv.id}),'finance_governance_versions_supersedes_id_key');
  console.log('J175/J196 constraints: PASS one version per subject number and one successor per version');
  const security=(await db.query("SELECT relname,relrowsecurity FROM pg_class WHERE relname IN ('finance_governance_drafts','finance_governance_versions')")).rows;
  assert.equal(security.length,2); assert.ok(security.every(r=>r.relrowsecurity));
  await assert.rejects(()=>db.transaction(async tx=>{ await tx.exec('SET LOCAL ROLE authenticated'); await tx.query('SELECT * FROM public.finance_governance_versions'); }),/permission denied/);
  console.log('J175/J196 immutable history: PASS UPDATE DELETE TRUNCATE and direct authenticated read refused; RLS enabled');
  const rollbackDraft=await draft('FUND_POLICY','policy',{rules:[fund]});
  const rollbackFundDraft=await draft('FUND','rollback-fund',{...fund,purpose_ref:'school-purpose-2'});
  const before=(await db.query('SELECT count(*)::int AS n FROM finance_governance_versions')).rows[0].n;
  const fundsBefore=(await db.query('SELECT count(*)::int AS n FROM restricted_funds')).rows[0].n;
  failAudit=true;
  await assert.rejects(()=>service.publish(actor(A),publication(rollbackDraft,{expected_previous_id:fp2.id}),now),/synthetic audit unavailable/);
  await assert.rejects(()=>service.publish(actor(A),publication(rollbackFundDraft),now),/synthetic audit unavailable/);
  failAudit=false;
  assert.equal((await db.query('SELECT count(*)::int AS n FROM finance_governance_versions')).rows[0].n,before);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM restricted_funds')).rows[0].n,fundsBefore);
  await db.query('INSERT INTO access_grant_revocations(tenant_id,organization_id,grant_id,revoked_by,reason,intent_id,request_digest,revoked_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',[T,O,approverGrant,ADMIN,'school-revoked',randomUUID(),'digest-0002',now]);
  await refusal(()=>service.publish(actor(A),publication(rollbackDraft,{expected_previous_id:fp2.id}),now),'OPERATION.NOT_PERMITTED');
  const reader=(userId)=>({ userId, mfaVerified:true, impersonated:false });
  const inSchool={ tenantWide:false, organizationIds:[O] };
  const listed=async (userId,s=inSchool)=>[...new Set((await service.listDrafts(T,s,{},reader(userId))).data.map(d=>d.family))].sort();
  const FUNDONLY=randomUUID();
  await db.query('INSERT INTO auth.users(id) VALUES ($1)',[FUNDONLY]);
  await db.query('INSERT INTO public.users(id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING',[FUNDONLY,T,'governance-fund@example.test','Synthetic','Principal']);
  await grant(FUNDONLY,['finance.governance.fund.draft']);
  assert.deepEqual(await listed(OTHER),[]);
  assert.deepEqual(await listed(ADMIN),[]);
  assert.deepEqual(await listed(A),[]);
  assert.deepEqual(await listed(FUNDONLY),['FUND']);
  assert.deepEqual(await listed(FUNDONLY,{ tenantWide:true, organizationIds:[] }),['FUND']);
  assert.deepEqual((await service.listDrafts(T,inSchool,{},{...reader(U),impersonated:true})).data,[]);
  console.log('J175/J196 reading drafts: PASS only a current school grant lists a family; a revoked approver lists nothing');
  const paged=[];
  let after;
  const scope={ tenantWide:false, organizationIds:[O] };
  do {
    const page=await service.listDrafts(T,scope,{limit:1,after},reader(U));
    assert.equal(page.data.length,1);
    paged.push(page.data[0].id);
    after=page.meta.nextCursor ?? undefined;
  } while(after);
  const held=(await db.query('SELECT id FROM finance_governance_drafts ORDER BY created_at DESC, id DESC')).rows.map(r=>r.id);
  assert.ok(held.length>2);
  assert.deepEqual(paged,held);
  assert.deepEqual((await service.listDrafts(T,{ tenantWide:false, organizationIds:[OTHER] },{},reader(U))).data,[]);
  console.log('J175/J196 recovery: PASS audit failure rolled back publication; revoked school-named approver refused; drafts paged one at a time inside the school');

  // FR-035-AC-1: one refused grant per condition, beside one that is accepted.
  const O2=randomUUID();
  await db.transaction(async tx=>{
    await tx.query('INSERT INTO organizations(id,tenant_id,name,type) VALUES ($1,$2,$3,$4)',[O2,T,'Second leaf','school']);
    await tx.query('INSERT INTO schools(tenant_id,organization_id,name,type,level) VALUES ($1,$2,$3,$4,$5)',[T,O2,'Second leaf','k12','primary']);
  });
  const person=async(tag)=>{
    const id=randomUUID();
    await db.query('INSERT INTO auth.users(id) VALUES ($1)',[id]);
    await db.query('INSERT INTO public.users(id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING',[id,T,'governance-'+tag+'@example.test','Synthetic','Principal']);
    return id;
  };
  const row=async(over)=>{
    const data={ id:randomUUID(), tenant_id:T, organization_id:O, scope_kind:'SCHOOL', status:'ACTIVE', effective_from:new Date(now.getTime()-60000), effective_to:null, granted_by:ADMIN, intent_id:randomUUID(), request_digest:'digest-0003', grant_key:'k-'+randomUUID(), role:null, mfa_condition:'NONE', purposes:[], forbidden_purposes:[], operations:['finance.governance.fund.publish'], ...over };
    const keys=Object.keys(data);
    await db.query('INSERT INTO access_grants('+keys.join(',')+') VALUES ('+keys.map((_,i)=>'$'+(i+1)).join(',')+')',Object.values(data));
    return data.id;
  };
  const revoke=(grantId)=>db.query('INSERT INTO access_grant_revocations(tenant_id,organization_id,grant_id,revoked_by,reason,intent_id,request_digest,revoked_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',[T,O,grantId,ADMIN,'school-revoked',randomUUID(),'digest-0004',now]);
  const holder=async(tag,over,mfaVerified=true)=>{
    const id=await person(tag);
    const grantId=await row({ principal_id:id, ...over });
    return { id, grantId, ask:()=>requireGovernanceGrant(api,{...actor(id),mfaVerified},'FUND','publish',now) };
  };
  await (await holder('control',{})).ask();
  await (await holder('control-mfa',{ mfa_condition:'REQUIRED' })).ask();
  const later=new Date(now.getTime()+3600000), earlier=new Date(now.getTime()-1000);
  for(const [tag,over,mfa] of [
    ['operation',{ operations:['finance.governance.fund.draft'] }],
    ['sibling',{ organization_id:O2 }],
    ['role',{ role:'teacher' }],
    ['revoked-status',{ status:'REVOKED' }],
    ['expired',{ effective_to:earlier }],
    ['future',{ effective_from:later }],
    ['mfa',{ mfa_condition:'REQUIRED' },false],
    ['purpose',{ purposes:['audit'] }],
    ['forbidden',{ forbidden_purposes:['audit'] }],
  ]) await refusal((await holder(tag,over,mfa??true)).ask,'OPERATION.NOT_PERMITTED');
  const revoked=await holder('revoked-row',{});
  await revoke(revoked.grantId);
  await refusal(revoked.ask,'OPERATION.NOT_PERMITTED');
  for(const [tag,admin] of [
    ['issuer-status',{ status:'SUPERSEDED' }],
    ['issuer-expired',{ effective_to:earlier }],
    ['issuer-future',{ effective_from:later }],
    ['issuer-school',{ organization_id:O2 }],
    ['issuer-role',{ role:'teacher' }],
    ['issuer-revoked',{}],
  ]) {
    const issuer=await person(tag+'-admin');
    const adminGrant=await row({ principal_id:issuer, granted_by:OTHER, operations:['BP-GRANT-ISSUE-001'], role:'school_administrator', ...admin });
    if(tag==='issuer-revoked') await revoke(adminGrant);
    await refusal((await holder(tag,{ granted_by:issuer })).ask,'OPERATION.NOT_PERMITTED');
  }
  for(const [change,undo] of [['is_active=false','is_active=true'],['archived_at=now()','archived_at=NULL']]) {
    const live=await holder('org-'+change.slice(0,8),{});
    await db.query('UPDATE organizations SET '+change+' WHERE id=$1',[O]);
    await refusal(live.ask,'OPERATION.NOT_PERMITTED');
    await db.query('UPDATE organizations SET '+undo+' WHERE id=$1',[O]);
    await live.ask();
  }
  console.log('J175/J196 grants: PASS one refused grant per condition beside an accepted one');

  // FR-035: a replay is the same creator in the same school; versions and the
  // latest version belong to one school.
  const P1=await person('publisher-one'), P2=await person('publisher-two');
  const bothDuties=['fund_policy','provider_policy'].flatMap(f=>['finance.governance.'+f+'.draft','finance.governance.'+f+'.publish']);
  await row({ principal_id:ADMIN, organization_id:O2, granted_by:OTHER, operations:['BP-GRANT-ISSUE-001'], role:'school_administrator' });
  for(const principal_id of [P1,P2]) for(const organization_id of [O,O2]) await row({ principal_id, organization_id, operations:bothDuties });
  const at=(userId,organizationId)=>({...actor(userId),organizationId});
  const policyDraft=(userId,organizationId)=>service.draft(at(userId,organizationId),{family:'FUND_POLICY',subject_ref:'policy',content:{rules:[fund]},intent_id:randomUUID()},now);
  const shared=randomUUID();
  const inO2=await service.publish(at(P1,O2),publication(await policyDraft(P2,O2),{intent_id:shared}),now);
  assert.equal(inO2.version,1);
  const byOther=await service.publish(at(P2,O2),publication(await policyDraft(P1,O2),{intent_id:shared,expected_previous_id:inO2.id}),now);
  assert.equal(byOther.version,2);
  const inO=await service.publish(at(P1,O),publication(await policyDraft(P2,O),{intent_id:shared,expected_previous_id:fp2.id}),now);
  assert.equal(inO.supersedes_id,fp2.id);
  assert.equal(await governedPublicationCurrent(api,T,O2,inO.id,now),false);
  await refusal(()=>service.publish(at(P1,O2),publication({id:fpd.id},{expected_previous_id:byOther.id}),now),'FINANCE.GOVERNANCE.NOT_AVAILABLE');
  console.log('J175/J196 scope: PASS replay is per creator and school; one school never publishes the draft of another');

  // FR-035: one live fund per content, per school.
  for(const principal_id of [P1,P2]) for(const organization_id of [O,O2]) await row({ principal_id, organization_id, operations:['finance.governance.fund.draft','finance.governance.fund.publish','finance.governance.fund_policy.draft','finance.governance.fund_policy.publish'] });
  const otherCustody={...fund,custody_ref:'school-custody-9'};
  await service.publish(at(P1,O),publication(await service.draft(at(P2,O),{family:'FUND_POLICY',subject_ref:'policy',content:{rules:[fund,otherCustody]},intent_id:randomUUID()},now),{expected_previous_id:inO.id}),now);
  const fundDraft=(subject_ref,content,school=O)=>service.draft(at(P2,school),{family:'FUND',subject_ref,content,intent_id:randomUUID()},now);
  const later1=new Date(now.getTime()+3600000), later2=new Date(now.getTime()+7200000);
  const twinA=await fundDraft('twin-a',fund), twinB=await fundDraft('twin-b',fund);
  const liveA=await service.publish(at(P1,O),publication(twinA),now);
  await refusal(()=>service.publish(at(P1,O),publication(twinB),now),'FINANCE.GOVERNANCE.VERSION_CONFLICT');
  const other=await service.publish(at(P1,O),publication(await fundDraft('twin-c',otherCustody)),now);
  assert.equal(other.version,1);
  assert.equal((await service.publish(at(P1,O2),publication(await fundDraft('twin-b',fund,O2)),now)).version,1);
  await service.publish(at(P1,O),publication(twinA,{expected_previous_id:liveA.id,event_kind:'RETIRE'}),now);
  const liveB=await service.publish(at(P1,O),publication(twinB,{effective_to:later1.toISOString()}),now);
  assert.equal(liveB.version,1);
  const afterExpiry=await service.publish(at(P1,O),publication(await fundDraft('twin-d',fund),{effective_from:later2.toISOString()}),now);
  assert.equal(afterExpiry.version,1);
  console.log('J175/J196 twin funds: PASS refused while live; allowed for other content, another school, after retirement and after expiry');

  const ONLY2=await person('only-two');
  await row({ principal_id:ONLY2, organization_id:O2, operations:['finance.governance.fund_policy.draft'] });
  const seen=(await service.listDrafts(T,{ tenantWide:false, organizationIds:[O,O2] },{limit:100},reader(ONLY2))).data;
  assert.ok(seen.length>0);
  assert.deepEqual([...new Set(seen.map(d=>d.organization_id))],[O2]);
  console.log('J175/J196 school grant listing: PASS a grant in one school lists no draft of another');
} finally { await db.close(); }
`;

it('J175/J196 replay the chain and exercise real policy, fund and provider writers', () => {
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
  expect(output).toContain('J175/J196 constraints: PASS');
  expect(output).toContain('J175/J196 reading drafts: PASS');
  expect(output).toContain('J175/J196 recovery: PASS');
  expect(output).toContain('J175/J196 grants: PASS');
  expect(output).toContain('J175/J196 scope: PASS');
  expect(output).toContain('J175/J196 twin funds: PASS');
  expect(output).toContain('J175/J196 school grant listing: PASS');
}, 190_000);
