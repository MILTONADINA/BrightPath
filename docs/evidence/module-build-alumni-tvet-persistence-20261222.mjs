// In-process persistence proof. No hosted service, Docker or shared stack.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';
const root = resolve(import.meta.dirname, '../..');
const require = createRequire(resolve(root, 'backend/package.json'));
require('ts-node').register({ transpileOnly: true, project: resolve(root, 'backend/tsconfig.json') });
const { publishCompetencyRule } = require(resolve(root, 'backend/src/tvet/competency/tvet-rule-publication.helper.ts'));
const { listCompetencyRulePublications } = require(resolve(root, 'backend/src/tvet/competency/tvet-rule-publication-history.helper.ts'));
const { invalidateCompetencyOutcome } = require(resolve(root, 'backend/src/tvet/competency/tvet-outcome-invalidation.helper.ts'));
const { TvetGovernedProducersService } = require(resolve(root, 'backend/src/tvet/competency/tvet-governed-producers.service.ts'));
const { listProducerRequests } = require(resolve(root, 'backend/src/tvet/competency/tvet-producer-submission.helper.ts'));
const { readInvalidationReview } = require(resolve(root, 'backend/src/tvet/competency/tvet-invalidation-review.helper.ts'));
const { loadTvetAwardRule } = require(resolve(root, 'backend/src/tvet/competency/tvet-competency-awards.helper.ts'));
const { loadTvetCompetencyRule } = require(resolve(root, 'backend/src/tvet/competency/tvet-competency-scope.ts'));
const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const { db, files, failures } = await replayChain(resolve(root, 'supabase/migrations'));
console.log(`REPLAY files=${files.length} failures=${failures.length}`);
for (const failure of failures) console.log(`REPLAY FAILURE ${failure.file}: ${failure.error}`);
try {
  assert.equal(failures.length, 0, 'Every migration must replay for this persistence proof');
  await db.query(`INSERT INTO public.tenants(id,name,type,slug,country_code) VALUES($1,'Synthetic institution','school','producer-proof','KE')`, [id(1)]);
  await db.exec('BEGIN');
  await db.query(`INSERT INTO public.organizations(id,tenant_id,name,type) VALUES($1,$2,'Synthetic school','school')`, [id(2),id(1)]);
  await db.query(`INSERT INTO public.schools(id,tenant_id,organization_id,name,type) VALUES($1,$2,$3,'Synthetic school','tvet')`, [id(16),id(1),id(2)]);
  await db.exec('COMMIT');
  for (const n of [3,4]) await db.query(`INSERT INTO public.users(id,tenant_id,email,first_name,last_name) VALUES($1,$2,$3,'Synthetic','Person')`, [id(n),id(1),`producer-${n}@example.invalid`]);
  await db.query(`INSERT INTO public.programs(id,tenant_id,organization_id,program_code,program_name,program_type,duration_years)
    VALUES($1,$2,$3,'P1','Synthetic programme','tvet',1)`, [id(6),id(1),id(2)]);
  await db.query(`INSERT INTO public.regulator_authority_versions(id,tenant_id,organization_id,regulator_id,version_no,regulator_name,jurisdiction_country,effective_from,source_document_ref,intent_id,intent_digest,created_by)
    VALUES($1,$2,$3,$4,1,'Synthetic authority','KE','2026-01-01','source-1',$5,'digest-1',$6)`, [id(8),id(1),id(2),id(9),id(10),id(4)]);
  await db.query(`INSERT INTO public.accreditor_vocabulary_versions(id,tenant_id,organization_id,accreditor_id,version_no,accreditor_name,source_document_ref,competencies,result_terms,intent_id,intent_digest,created_by)
    VALUES($1,$2,$3,$4,1,'Synthetic accreditor','source-1','[{"code":"u1","title":"Unit","status":"active"}]','[{"term":"C","label":"C"},{"term":"NYC","label":"NYC"}]',$5,'digest-1',$6)`, [id(11),id(1),id(2),id(12),id(13),id(4)]);
  await db.query(`INSERT INTO public.certification_rule_versions(id,tenant_id,organization_id,programme_id,version_no,regulator_authority_version_id,accreditor_vocabulary_version_id,composition_rule,source_document_ref,intent_id,intent_digest,created_by)
    VALUES($1,$2,$3,$4,1,$5,$6,'{"operator":"all_of","components":[{"evidence":"practical","satisfying_terms":["C"]}],"award_term":"C","not_awarded_term":"NYC"}','source-1',$7,'digest-1',$8)`, [id(7),id(1),id(2),id(6),id(8),id(11),id(14),id(4)]);
  const query = async (sql) => (await db.query(sql.text, sql.values)).rows;
  const execute = async (sql) => (await db.query(sql.text, sql.values)).affectedRows ?? 0;
  const tx = { $queryRaw: query, $executeRaw: execute, audit_logs: { create: async ({ data }) => {
    const result = await db.query(`INSERT INTO public.audit_logs(tenant_id,school_id,user_id,action,resource_type,resource_id,changes,status)
      VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8) RETURNING id`, [data.tenant_id,data.school_id,data.user_id,data.action,data.resource_type,data.resource_id,JSON.stringify(data.changes),data.status]);
    return result.rows[0];
  } } };
  const store = { $transaction: async (work) => {
    await db.exec('BEGIN');
    try { const result = await work(tx); await db.exec('COMMIT'); return result; }
    catch (error) { await db.exec('ROLLBACK'); throw error; }
  } };
  const ctx = { tenantId:id(1),organizationId:id(2),actorId:id(3) };
  const input = { intentId:id(5),authorId:id(4),reason:'Reviewed authority mapping',evidenceRef:'source-1',
    effectiveFrom:new Date('2026-12-22T00:00:00Z'),effectiveUntil:null,
    programmeId:id(6),ruleKey:'rule-1',baseVersion:0,certificationRuleVersionId:id(7),accreditorRef:'authority-1',
    mappingEvidenceRef:'mapping-1',definition: {
      vocabulary:{competent:['C'],notYetCompetent:['NYC']},components:[{key:'practical',evidenceForms:['practical']}],
      composition:{kind:'all',components:['practical']},accommodations:[],
      assessorAuthority:{requireQualification:true,requireIndependence:true,requireSecondAssessor:false},attemptPolicy:null,awardRule:null,
    } };
  const approvers = { isNamedApprover: async () => true };
  await db.exec('SET ROLE service_role');
  const first = await publishCompetencyRule(store,ctx,input,approvers);
  assert.equal(first.id,id(5));
  assert.deepEqual(await publishCompetencyRule(store,ctx,input,approvers),first);
  await assert.rejects(publishCompetencyRule(store,ctx,{ ...input,effectiveFrom:new Date('2026-12-23T00:00:00Z') },approvers));
  const next = await publishCompetencyRule(store,ctx,{ ...input,intentId:id(15),baseVersion:1 },approvers);
  assert.equal(next.version_no,2);
  assert.equal(next.definition.publication.supersedes,first.id);
  assert.deepEqual((await db.query('SELECT definition FROM public.competency_rule_versions WHERE id=$1',[id(5)])).rows[0].definition,first.definition);
  const counts = (await db.query(`SELECT (SELECT count(*)::int FROM public.competency_rule_versions) AS versions,
    (SELECT count(*)::int FROM public.audit_logs WHERE resource_type='competency_rule_versions') AS audits`)).rows[0];
  assert.deepEqual(counts,{versions:2,audits:2});
  const brokenAuditStore = { $transaction: (work) => store.$transaction((client) => work({
    ...client, audit_logs: { create: async () => { throw new Error('audit unavailable'); } },
  })) };
  await assert.rejects(publishCompetencyRule(brokenAuditStore,ctx,{...input,intentId:id(17),baseVersion:2},approvers), /audit unavailable/);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.competency_rule_versions WHERE id=$1',[id(17)])).rows[0].n,0);
  await assert.rejects(publishCompetencyRule(store,ctx,input), (error) => error.response.code === 'PRODUCER.NAMED_APPROVER.REQUIRED');
  console.log('PASS J160 whole-chain persisted publication, exact replay, window substitution refusal, supersession and atomic audit: 2 versions / 2 audits');
  console.log('PASS J160 service_role write privileges, missing-approver refusal and audit-failure transaction rollback');
  const historyQuery = { programmeId:id(6),ruleKey:'rule-1',limit:1 };
  const history = await listCompetencyRulePublications(store,ctx,historyQuery,approvers);
  assert.equal(history.data[0].id,id(15));
  assert.equal(history.next_cursor,2);
  const older = await listCompetencyRulePublications(store,ctx,{...historyQuery,beforeVersion:history.next_cursor},approvers);
  assert.equal(older.data[0].id,first.id);
  assert.equal(older.next_cursor,null);
  assert.deepEqual(older.data[0].definition,first.definition);
  assert.deepEqual((await listCompetencyRulePublications(store,ctx,{...historyQuery,programmeId:id(999)},approvers)).data,[]);
  assert.deepEqual((await listCompetencyRulePublications(store,{...ctx,tenantId:id(999)},historyQuery,approvers)).data,[]);
  assert.deepEqual((await listCompetencyRulePublications(store,{...ctx,organizationId:id(999)},historyQuery,approvers)).data,[]);
  assert.deepEqual((await listCompetencyRulePublications(store,ctx,{...historyQuery,ruleKey:'other-rule'},approvers)).data,[]);
  await assert.rejects(listCompetencyRulePublications(store,ctx,historyQuery), (error) => error.response.code === 'PRODUCER.NAMED_APPROVER.REQUIRED');
  console.log('PASS J160 persisted reviewer history: retained provenance, exclusive cursor, tenant/school/programme/rule isolation and default refusal');
  await db.exec('RESET ROLE');
  await db.query(`INSERT INTO public.students(id,tenant_id,organization_id,admission_number,first_name,last_name)
    VALUES($1,$2,$3,'S1','Synthetic','Learner')`,[id(21),id(1),id(2)]);
  await db.query(`INSERT INTO public.staff(id,tenant_id,organization_id,user_id,staff_number,employee_type,designation,gender,phone,hire_date)
    VALUES($1,$2,$3,$4,'T1','teacher','Assessor','other','0000','2026-01-01')`,[id(22),id(1),id(2),id(4)]);
  await db.query(`INSERT INTO public.competency_unit_versions(id,tenant_id,organization_id,unit_key,version_no,state,learning_outcomes,required_evidence,components,provenance,rule_version_id,created_by,intent_id,request_digest)
    VALUES($1,$2,$3,'unit-1',1,'published','[]','[]','["practical"]','{}',$4,$5,$6,'digest-1')`,[id(23),id(1),id(2),id(5),id(4),id(25)]);
  await db.query(`INSERT INTO public.competency_attempts(id,tenant_id,organization_id,student_id,unit_version_id,rule_version_id,attempt_no,policy_snapshot,appeal_state,opened_by,intent_id,request_digest)
    VALUES($1,$2,$3,$4,$5,$6,1,'{}','none',$7,$8,'digest-1')`,[id(24),id(1),id(2),id(21),id(23),id(5),id(4),id(26)]);
  await db.query(`INSERT INTO public.competency_component_outcomes(id,tenant_id,organization_id,attempt_id,student_id,unit_version_id,rule_version_id,component_key,value,assessor_staff_id,evidence_form,evidence_refs,intent_id,request_digest)
    VALUES($1,$2,$3,$4,$5,$6,$7,'practical','C',$8,'practical','[]',$9,'digest-1')`,[id(20),id(1),id(2),id(24),id(21),id(23),id(5),id(22),id(27)]);
  const correction = { intentId:id(28),authorId:id(4),reason:'Evidence disputed',evidenceRef:'correction-1',
    effectiveFrom:new Date('2026-12-22T00:00:00Z'),effectiveUntil:null,outcomeId:id(20),expectedRuleVersionId:id(5) };
  await db.exec('SET ROLE service_role');
  const invalidated = await invalidateCompetencyOutcome(store,ctx,correction,approvers);
  assert.deepEqual(await invalidateCompetencyOutcome(store,ctx,correction,approvers),invalidated);
  await assert.rejects(invalidateCompetencyOutcome(store,ctx,{...correction,reason:'Changed request'},approvers));
  assert.equal((await db.query('SELECT value FROM public.competency_component_outcomes WHERE id=$1',[id(20)])).rows[0].value,'C');
  const review = (await db.query(`SELECT changes->'evidence'->>'downstream_review' AS state FROM public.audit_logs WHERE resource_id=$1`,[id(28)])).rows[0];
  assert.equal(review.state,'REQUIRED');
  console.log('PASS J162 whole-chain persisted invalidation, exact replay, changed-request refusal, original outcome retained and durable downstream review');
  // Round 4: real creator -> immutable submission -> independent reviewer ->
  // effective record, through the application service and real SQL transport.
  const prisma = { ...store,
    organizations: { findFirst: async ({where}) => (await db.query(`SELECT o.id FROM public.organizations o
      JOIN public.schools s ON s.organization_id=o.id AND s.tenant_id=o.tenant_id
      WHERE o.tenant_id=$1 AND o.id=$2 AND o.is_active AND s.is_active AND o.type<>'group'`,[where.tenant_id,where.id])).rows[0] ?? null },
    staff: { findFirst: async ({where}) => (await db.query(`SELECT id FROM public.staff
      WHERE tenant_id=$1 AND organization_id=$2 AND user_id=$3 AND deleted_at IS NULL`,[where.tenant_id,where.organization_id,where.user_id])).rows[0] ?? null },
  };
  const service = new TvetGovernedProducersService(prisma,approvers);
  const defaultService = new TvetGovernedProducersService(prisma);
  const actor = (person) => ({userId:id(person),roles:[],scope:{tenantWide:false,organizationIds:[id(2)]}});
  const call = (method,person,...args) => service[method](id(1),id(2),...args,actor(person));
  const submission = {family:'competency_rule_versions',input:{...input,intentId:id(50),baseVersion:2}};
  const request = await defaultService.submit(id(1),id(2),submission,actor(4));
  assert.equal(request.decision,null);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.competency_rule_versions WHERE id=$1',[id(50)])).rows[0].n,0);
  assert.deepEqual(await call('submit',4,submission),request);
  await assert.rejects(call('submit',4,{...submission,input:{...submission.input,reason:'substituted'}}));
  await assert.rejects(call('submit',3,submission));
  const approval={intentId:id(51),submissionId:id(50),decision:'approve',reason:'Independent source review',evidenceRef:'review-1'};
  await assert.rejects(defaultService.review(id(1),id(2),approval,actor(3)),e=>e.response.code==='PRODUCER.NAMED_APPROVER.REQUIRED');
  await assert.rejects(call('review',4,approval),e=>e.response.code==='PRODUCER.SELF_APPROVAL.REFUSED');
  const approved=await call('review',3,approval);
  assert.deepEqual(await call('review',3,approval),approved);
  await assert.rejects(call('review',3,{...approval,decision:'reject'}));
  const published=(await call('rules',3,{programmeId:id(6),ruleKey:'rule-1',limit:1})).data[0];
  assert.equal(published.id,id(50));
  assert.equal(published.definition.publication.author_id,id(4));
  assert.equal(published.definition.publication.supersedes,id(15));
  const rejectedInput={...submission,input:{...submission.input,intentId:id(52),baseVersion:3}};
  await call('submit',4,rejectedInput);
  await call('review',3,{...approval,intentId:id(53),submissionId:id(52),decision:'reject'});
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.competency_rule_versions WHERE id=$1',[id(52)])).rows[0].n,0);
  const ownPage=await call('requests',4,submission.family,{own:true,limit:1});
  assert.equal(ownPage.data[0].id,id(50));
  assert.equal(ownPage.data[0].decision,'approve');
  assert.equal(ownPage.data[0].review_reason,approval.reason);
  assert.equal(ownPage.data[0].review_evidence_ref,approval.evidenceRef);
  assert.equal(ownPage.data[0].reviewer_id,id(3));
  assert.equal(ownPage.next_cursor,id(50));
  assert.equal((await call('requests',4,submission.family,{own:true,afterId:ownPage.next_cursor,limit:1})).data[0].decision,'reject');
  assert.deepEqual((await call('requests',3,submission.family,{own:true})).data,[]);
  await assert.rejects(service.requests(id(1),id(999),submission.family,{},actor(3)));
  for (const wrong of [{...ctx,tenantId:id(999)},{...ctx,organizationId:id(999)}]) {
    assert.deepEqual((await listProducerRequests(store,wrong,submission.family,{},approvers)).data,[]);
  }
  const brokenSubmissionService=new TvetGovernedProducersService({...prisma,...brokenAuditStore},approvers);
  await assert.rejects(brokenSubmissionService.submit(id(1),id(2),{...submission,input:{...submission.input,intentId:id(54)}},actor(4)),/audit unavailable/);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.tvet_producer_submissions WHERE id=$1',[id(54)])).rows[0].n,0);
  console.log('PASS J160 creator-to-reviewer persistence: pending has no effect; independent approval publishes exact request; rejection, replay, history and scope isolation hold');
  const ruleReader = { competency_rule_versions: { findFirst: async ({where}) =>
    (await db.query(`SELECT id,version_no,definition FROM public.competency_rule_versions
      WHERE tenant_id=$1 AND organization_id=$2 AND approved_at IS NOT NULL
        AND ($3::uuid IS NULL OR program_id=$3::uuid) AND ($4::uuid IS NULL OR id=$4::uuid)
      ORDER BY approved_at DESC,version_no DESC LIMIT 1`,
    [where.tenant_id,where.organization_id,where.program_id ?? null,where.id ?? null])).rows[0] ?? null } };
  assert.equal(await loadTvetAwardRule(ruleReader,ctx,id(6)),null);
  const future={family:submission.family,input:{...submission.input,intentId:id(71),baseVersion:3,effectiveFrom:new Date('2099-01-01T00:00:00Z')}};
  await call('submit',4,future);
  await call('review',3,{...approval,intentId:id(72),submissionId:id(71)});
  await assert.rejects(loadTvetAwardRule(ruleReader,ctx,id(6)),e=>e.response.code==='COMPETENCY.RULE.NOT_EFFECTIVE');
  assert.equal((await loadTvetCompetencyRule(ruleReader,ctx,id(5))).id,id(5));
  console.log('PASS J160 persisted new award rule selection rejects future publication while historical rule stays pinned');
  // A real new attempt/outcome, not a rewrite or import of the prior evidence.
  await db.query(`INSERT INTO public.competency_attempts(id,tenant_id,organization_id,student_id,unit_version_id,rule_version_id,attempt_no,policy_snapshot,appeal_state,opened_by,intent_id,request_digest)
    VALUES($1,$2,$3,$4,$5,$6,2,'{}','none',$7,$8,'digest-1')`,[id(60),id(1),id(2),id(21),id(23),id(5),id(4),id(62)]);
  await db.query(`INSERT INTO public.competency_component_outcomes(id,tenant_id,organization_id,attempt_id,student_id,unit_version_id,rule_version_id,component_key,value,assessor_staff_id,evidence_form,evidence_refs,intent_id,request_digest)
    VALUES($1,$2,$3,$4,$5,$6,$7,'practical','C',$8,'practical','[]',$9,'digest-1')`,[id(61),id(1),id(2),id(60),id(21),id(23),id(5),id(22),id(63)]);
  const invalidationSubmission={family:'competency_outcome_invalidations',input:{...correction,intentId:id(64),outcomeId:id(61)}};
  await call('submit',4,invalidationSubmission);
  const invalidateApproval={...approval,intentId:id(65),submissionId:id(64)};
  // Fail audit after the effective insert: BOTH effect and approval must roll back.
  const brokenService=new TvetGovernedProducersService({...prisma,...brokenAuditStore},approvers);
  await assert.rejects(brokenService.review(id(1),id(2),invalidateApproval,actor(3)),/audit unavailable/);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.competency_outcome_invalidations WHERE id=$1',[id(64)])).rows[0].n,0);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.tvet_producer_reviews WHERE submission_id=$1',[id(64)])).rows[0].n,0);
  await assert.rejects(defaultService.review(id(1),id(2),invalidateApproval,actor(3)),e=>e.response.code==='PRODUCER.NAMED_APPROVER.REQUIRED');
  await call('review',3,invalidateApproval);
  assert.equal((await call('invalidation',3,id(64))).review_state,'REQUIRED');
  const downstream={intentId:id(66),invalidationId:id(64),reason:'Retained original evidence reviewed',evidenceRef:'review-evidence-1',followUpRef:'separate-award-review-1'};
  await assert.rejects(call('recordReview',4,downstream),e=>e.response.code==='PRODUCER.SELF_APPROVAL.REFUSED');
  const receipt=await call('recordReview',3,downstream);
  assert.deepEqual(await call('recordReview',3,downstream),receipt);
  await assert.rejects(call('recordReview',3,{...downstream,followUpRef:'substitution'}));
  const reviewed=await call('invalidation',3,id(64));
  assert.equal(reviewed.review_state,'RECORDED');
  assert.equal(reviewed.invalidation.rule_version_id,id(5));
  assert.equal(reviewed.reviews.length,1);
  assert.equal(reviewed.reviews[0].changes.evidence.follow_up_ref,downstream.followUpRef);
  // Audit ids are random: only the nil UUID sorts before every one of them.
  const exhausted=await readInvalidationReview(store,ctx,id(64),approvers,'00000000-0000-0000-0000-000000000000');
  assert.deepEqual(exhausted.reviews,[]);
  assert.equal(exhausted.review_state,'RECORDED');
  for (const wrong of [{...ctx,tenantId:id(999)},{...ctx,organizationId:id(999)}]) {
    await assert.rejects(readInvalidationReview(store,wrong,id(64),approvers),/Not found/);
  }
  assert.equal((await db.query('SELECT value FROM public.competency_component_outcomes WHERE id=$1',[id(61)])).rows[0].value,'C');
  console.log('PASS J162 creator-to-reviewer persistence: independent invalidation, atomic rollback, pinned original outcome/rule and retained downstream human review with faithful replay');
  // Database protections; the one trigger disabled below is named where it is.
  await assert.rejects(db.query('UPDATE public.tvet_producer_submissions SET payload=payload WHERE id=$1',[id(50)]));
  await db.exec('RESET ROLE');
  await assert.rejects(db.query('DELETE FROM public.tvet_producer_submissions WHERE id=$1',[id(50)]),/TVET_PRODUCER_HISTORY_APPEND_ONLY/);
  await assert.rejects(db.exec('TRUNCATE public.tvet_producer_reviews'),/TVET_PRODUCER_HISTORY_APPEND_ONLY/);
  await assert.rejects(db.query(`INSERT INTO public.tvet_producer_reviews(id,tenant_id,organization_id,submission_id,reviewer_id,decision,reason,evidence_ref,request_digest)
    VALUES($1,$2,$3,$4,$5,'approve','reason-1','evidence-1','digest-1')`,[id(70),id(1),id(2),id(52),id(4)]),/PRODUCER.SELF_APPROVAL.REFUSED/);
  // Every UPDATE, DELETE and TRUNCATE guard of both tables, one assertion each.
  for (const table of ['tvet_producer_submissions', 'tvet_producer_reviews']) {
    for (const statement of [`UPDATE public.${table} SET request_digest=request_digest`, `DELETE FROM public.${table}`, `TRUNCATE public.${table} CASCADE`]) {
      await db.exec('BEGIN');
      // TRUNCATE CASCADE also fires the referencing table's guard; silence it so
      // that only the guard of the named table can refuse.
      if (statement.startsWith('TRUNCATE') && table === 'tvet_producer_submissions') {
        await db.exec('ALTER TABLE public.tvet_producer_reviews DISABLE TRIGGER tvet_producer_reviews_no_truncate');
      }
      await assert.rejects(db.exec(statement), /TVET_PRODUCER_HISTORY_APPEND_ONLY/, statement);
      await db.exec('ROLLBACK');
    }
    const flags = (await db.query(`SELECT relrowsecurity AS rls,
      has_table_privilege('anon', oid, 'SELECT') AS anon, has_table_privilege('authenticated', oid, 'SELECT') AS authenticated,
      has_table_privilege('service_role', oid, 'UPDATE') AS service_update, has_table_privilege('service_role', oid, 'DELETE') AS service_delete
      FROM pg_class WHERE oid=$1::regclass`, [`public.${table}`])).rows[0];
    assert.deepEqual(flags, { rls: true, anon: false, authenticated: false, service_update: false, service_delete: false }, table);
  }
  console.log('PASS FR-017 guards: update/delete/truncate refused on both tables, RLS on, no client or rewrite privilege');
  await db.exec('SET ROLE authenticated');
  await assert.rejects(db.query('SELECT * FROM public.tvet_producer_submissions'));
  await db.exec('RESET ROLE');
  console.log('PASS new request/review stores: service_role insert/read only; immutable row/truncate guards, database self-review refusal and authenticated denial');
} finally { await db.close(); }
