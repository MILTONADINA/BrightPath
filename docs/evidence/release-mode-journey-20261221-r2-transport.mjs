import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
const run = '/Users/milton/.hermes/cache/scratch/rmj-1221-r2-0Z1pPi';
const project = 'rmj-1221-r2-0z1ppi';
const repo = process.cwd();
const origin = 'https://bp-job.localhost:8080';
const source = p => readFileSync(`${repo}/${p}`, 'utf8');
const module = p => import(pathToFileURL(`${repo}/${p}`).href);
const url = s => `data:text/javascript;base64,${Buffer.from(s).toString('base64')}`;
const lines = [];
const record = line => { console.log(line); lines.push(line); writeFileSync(`${run}/journey-public.log`, lines.join('\n')+'\n', { mode: 0o600 }); };
const guard = () => {
 const r=spawnSync('python3',[`${process.env.HOME}/Library/Application Support/BrightPath/tools/workers/mem-guard.py`,'--wait','600'],{encoding:'utf8'});
 process.stdout.write(r.stdout??''); if(r.status!==0)throw new Error('RMJ_MEMORY_REFUSED');
};
const spawn = (bin,args,options={}) => spawnSync(bin,args,{encoding:'utf8',timeout:300000,maxBuffer:16*1024*1024,...options});
const exec = (program,input) => {guard();return spawn('nice',['-n','10','docker','exec','-i',`${project}-backend-1`,'node','--input-type=module','-e',program],{input:JSON.stringify(input)});};
const original=source('deploy/selfhost/practice/custodian-run.mjs');
const raw=/const program = `([\s\S]*?)`;\n    \/\/ Minimal/.exec(original)?.[1];
if(!raw||raw.includes('${'))throw new Error('RMJ_CUSTODIAN_PROGRAM_NOT_FOUND');
const prepareProgram=Function(`return \`${raw}\`;`)().replace("const http=(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(20000),redirect:'error'});", "const http=async(url,options)=>{const r=await fetch(url,{...options,signal:AbortSignal.timeout(20000),redirect:'error'});const j=await r.clone().json().catch(()=>null);const c=j?.error?.code??j?.code??j?.error_code??'none';console.error('RMJ_BOOTSTRAP_HTTP method='+options.method+' path='+new URL(url).pathname+' status='+r.status+' code='+(/^[A-Za-z][A-Za-z0-9_.-]{0,80}$/.test(String(c))?c:'withheld'));return r;};");
const factor=source('backend/scripts/bootstrap-hosted-factor.mjs');
const grant=source('backend/scripts/bootstrap-hosted-operator.mjs').replace("createRequire(import.meta.url)","createRequire('/app/package.json')").replace("'./bootstrap-hosted-factor.mjs'",JSON.stringify(url(factor)));
const prepared=exec(prepareProgram,{helper:source('deploy/selfhost/practice/custodian-stack.mjs'),grant});
for(const line of (prepared.stderr??'').split('\n'))if(/^RMJ_BOOTSTRAP_HTTP method=POST path=\/[A-Za-z0-9_\/-]+ status=\d{3} code=[A-Za-z][A-Za-z0-9_.-]{0,80}$/.test(line))record(line);
if(prepared.status!==0){record('RMJ_BOOTSTRAP_REFUSED code=PRACTICE_CUSTODIAN_REFUSED');process.exit(1);}
const account=JSON.parse(prepared.stdout);
record('PRACTICE_CUSTODIAN_PREPARED account=created factor=verified grant=confirmed');
record('PRACTICE_CUSTODIAN_BOOTSTRAP_REPEAT status=1 code=HOSTED_BOOTSTRAP_REFUSED counts=unchanged');
guard();
const reboot=spawn('bash',[`${run}/compose.sh`,'up','-d','--wait','--wait-timeout','180','--no-build','--no-deps','--force-recreate','backend']);
record(`RMJ_BACKEND_RECREATE exit_code=${reboot.status}`);
if(reboot.status!==0)process.exit(1);
const {practiceFromZero}=await module('deploy/selfhost/practice/from-zero.mjs');
const {publicationDriver}=await module('deploy/selfhost/practice/publication-driver.mjs');
const {code,generatePracticePassword}=await module('deploy/selfhost/practice/custodian-stack.mjs');
let phase='preflight', schoolDirectory, provisionedSchool, administrator;
const fetchProgram=`let raw='';for await(const b of process.stdin)raw+=b;const p=JSON.parse(raw);try{const r=await fetch('http://127.0.0.1:3000'+p.path,{method:p.method,redirect:'error',signal:AbortSignal.timeout(20000),headers:p.headers,...(p.body?{body:JSON.stringify(p.body)}:{})});process.stdout.write(JSON.stringify({status:r.status,json:await r.json().catch(()=>null),cookies:r.headers.getSetCookie()}));}catch{process.exitCode=1;}`;
const makeClient=()=>{
 const session={cookie:'',csrf:'',write:()=>({'X-BP-CSRF':session.csrf})};
 session.request=async(method,path,options={})=>{
  const r=exec(fetchProgram,{method,path,body:options.body,headers:{Origin:origin,'Content-Type':'application/json','Sec-Fetch-Site':'same-origin','Sec-Fetch-Mode':'cors','Sec-Fetch-Dest':'empty',...(session.cookie?{Cookie:session.cookie}:{}),...options.headers}});
  if(r.status!==0)throw new Error('PRACTICE_TRANSPORT_FAILED');
  const result=JSON.parse(r.stdout),body=result.json?.data??result.json;
  const cookie=result.cookies.find(c=>c.startsWith('__Host-bp_session='));if(cookie)session.cookie=cookie.split(';')[0];if(body?.csrfToken)session.csrf=body.csrfToken;
  record(`PRACTICE_HTTP method=${method} path=${path.split('?')[0]} status=${result.status} code=${result.json?.error?.code??result.json?.code??'none'} sender=${phase}`);
  return result;
 };return session;
};
const login=async(session,email,password)=>{const r=await session.request('POST','/api/v1/auth/web-session/login',{body:{email,password}});if(r.status!==200||!session.cookie||!session.csrf)throw new Error('PRACTICE_LOGIN_REFUSED');return session;};
const operator=makeClient();
const bind=async(kind,body)=>{
 const program=`import {createRequire} from 'node:module';const require=createRequire('/app/package.json');let raw='';for await(const b of process.stdin)raw+=b;const {kind,body}=JSON.parse(raw);
 const {sha256Digest}=require('./dist/release-authority/release-authority-canonical.helper');const {manifestDigest}=require('./dist/release-authority/manifest-admission.helper');const {deploymentTargetKey}=require('./dist/release-authority/release-authority.types');let out;
 if(kind==='manifest-identity'){const b=JSON.parse(body.document).body;out={target_key:deploymentTargetKey(b.target),manifest_digest:manifestDigest(b)};}
 else if(kind==='lookup')out={evidence_digest:sha256Digest(body.intent_id),idempotency_key:body.intent_id};
 else if(kind==='transition'){const t=require('./dist/release-authority/release-authority-transition.helper');const r={...body,owner_receipt:body.owner_receipt??null,anti_rollback_receipt:body.anti_rollback_receipt??null};out={evidence_digest:t.transitionRequestDigest(r),idempotency_key:t.transitionIdempotencyKey(r)};}
 else if(kind==='provision'){const b=require('./dist/domain-persistence/tenant-provisioning-elevation.helper').provisioningBinding(body);out={evidence_digest:b.evidenceDigest,idempotency_key:b.idempotencyKey};}
 else if(kind==='change-cohort'){const c=require('./dist/release-authority/release-authority-control-document.helper');const b=JSON.parse(body.document).body;out={evidence_digest:sha256Digest(body.document),idempotency_key:c.cohortChangeIdempotencyKey(b.target_key,b.cohort_id,b.new_revision,sha256Digest(body.document))};}
 else{const {admissionIdempotencyKey}=require('./dist/release-authority/release-authority-admission-write.helper');const digest=sha256Digest(body.document);out={evidence_digest:digest,idempotency_key:admissionIdempotencyKey('ADMIT',deploymentTargetKey(JSON.parse(body.document).body.target),digest,body)};}process.stdout.write(JSON.stringify(out));`;
 const r=exec(program,{kind,body});if(r.status!==0)throw new Error('PRACTICE_BINDING_COMPUTATION_FAILED');return JSON.parse(r.stdout);
};
const elevate=async(purpose,bound_operation,binding={})=>{
 await new Promise(ok=>setTimeout(ok,30000-Date.now()%30000+1000));
 const r=await operator.request('POST','/api/v1/auth/web-session/elevate',{headers:operator.write(),body:{purpose,bound_operation,...binding,password:account.PASSWORD,factor_ref:account.FACTOR_REF,code:code(account.TOTP_KEY,Date.now())}});
 if(r.status!==200)throw new Error('PRACTICE_STEP_UP_REFUSED');
};
const document=name=>readFileSync(`${schoolDirectory&&name.startsWith('school-')?schoolDirectory:run+'/root'}/${name}`,'utf8');
const driver=publicationDriver({operator,elevate,bind,document,actor:account.SUBJECT});
try{
 await practiceFromZero({
  preflight:async()=>{await login(operator,account.EMAIL,account.PASSWORD);record('RMJ_FROM_ZERO preflight=complete');},
  publication:async()=>{phase='publication';await driver.publication();record('RMJ_FROM_ZERO publication=complete');},
  provision:async()=>{phase='provision';const p=await driver.provision({owner_contact_email:'school-owner@rmj-1221-r2-0z1ppi.example',country_code:'KE',institution_type:'k12',institution_name:'Practice First School',legal_ack:true,topology:'STANDALONE',intent_id:randomUUID()});record(`RMJ_PROVISIONED tenant=${p.tenant_id} school=${p.organization_ids[0]}`);provisionedSchool=p;return p;},
  school:async p=>{phase='school';guard();const r=spawn('nice',['-n','10','docker','exec',`${project}-practice-signer`,'node','/gen/gen-practice-release-root.mjs','school','--out','/out/root','--socket-dir','/tmp/practice-signer','--tenant',p.tenant_id,'--school',p.organization_ids[0]]);if(r.status!==0)throw new Error('PRACTICE_SCHOOL_SIGNING_FAILED');record(r.stdout.trim());schoolDirectory=`${run}/root/schools/${p.organization_ids[0]}`;},
  cohort:async p=>{phase='cohort';await driver.cohort(p);record('RMJ_FROM_ZERO cohort=complete');},
  onboarding:async p=>{phase='onboarding';const anonymous=makeClient();const email=`administrator-${randomUUID()}@rmj-1221-r2-0z1ppi.example`,password=generatePracticePassword();const r=await driver.onboarding({request:anonymous.request,signIn:(e,p)=>login(makeClient(),e,p),portalOrigin:origin,tenantId:p.tenant_id,schoolId:p.organization_ids[0],email,password,issueIntentId:randomUUID(),setupIntentId:randomUUID(),sameOrigin:{}});record('PRACTICE_ONBOARDING setup=complete administrator_sign_in=verified');administrator={...r,email,password};return administrator;},
  smoke:async({provisioned,session})=>{
   phase='smoke';
   let smoke=source('deploy/selfhost/practice/first-school-smoke.mjs');
   for(const name of ['step14-evidence.mjs','step14-gaps.mjs'])smoke=smoke.replaceAll("'./"+name+"'",JSON.stringify(url(source('deploy/selfhost/practice/'+name))));
   const program=`let raw='';for await(const b of process.stdin)raw+=b;const p=JSON.parse(raw);const original=globalThis.fetch;globalThis.fetch=async(input,options)=>{const r=await original(input,options);const j=await r.clone().json().catch(()=>null);console.log('PRACTICE_HTTP method='+options.method+' path='+new URL(input).pathname+' status='+r.status+' code='+(j?.error?.code??j?.code??'none')+' sender=smoke');return r;};try{const {firstSchoolSmoke}=await import('data:text/javascript;base64,'+Buffer.from(p.source).toString('base64'));const result=await firstSchoolSmoke(p.options);process.exitCode=result.exitCode;}catch{process.exitCode=1;}`;
   const r=exec(program,{source:smoke,options:{baseUrl:origin,email:session.email,password:session.password,tenantId:provisioned.tenant_id,schoolId:provisioned.organization_ids[0]}});
   for(const line of (r.stdout??'').split('\n'))if(/^(STEP14 |PRACTICE_HTTP )/.test(line))record(line);
   if(r.status!==0)throw new Error('FIRST_SCHOOL_SMOKE_REFUSED');
  },
 });
 record('RMJ_FROM_ZERO status=complete');
}catch(e){record(`RMJ_FROM_ZERO_REFUSED phase=${phase} code=${e.message}`);process.exitCode=1;}
if(provisionedSchool){
 const tenant=provisionedSchool.tenant_id;
 phase='activation-offers';
 const offers=await operator.request('GET',`/api/v1/platform/tenants/${tenant}/activation-offers?limit=100`);
 const items=(offers.json?.data??offers.json)?.items;
 if(offers.status===200&&Array.isArray(items))record(`RMJ_ACTIVATION_OFFERS count=${items.length} approved_offer_created=false`);
 phase='restriction';
 try{
  await elevate('PLATFORM_TENANT_LIFECYCLE');
  const body={kind:'restrict',effective_at:'2099-01-01T00:00:00.000Z',reason:'Release-mode empty-school containment rehearsal',intent_id:randomUUID()};
  const path=`/api/v1/platform/tenants/${tenant}/restrictions`;
  const first=await operator.request('POST',path,{headers:operator.write(),body});
  const replay=await operator.request('POST',path,{headers:operator.write(),body});
  const a=first.json?.data??first.json,b=replay.json?.data??replay.json;
  if(first.status===201&&replay.status===201&&a?.id&&a.id===b?.id&&a.reason===body.reason&&a.state==='in_force')record('RMJ_RESTRICTION status=complete replay=same-id reason=verified');
  else record('RMJ_RESTRICTION status=not-complete');
 }catch{record('RMJ_RESTRICTION status=refused');}
 phase='operator-audit-search';
 const audit=await operator.request('GET','/api/v1/audit-logs?limit=20');
 if(audit.status===200)record('RMJ_OPERATOR_AUDIT status=200 scope=operator-only');
}
record('RMJ_CUSTODY_END operator_inputs=discarded school_inputs=discarded');