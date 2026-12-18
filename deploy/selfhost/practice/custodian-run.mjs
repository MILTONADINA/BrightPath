import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createInterface } from 'node:readline/promises';

export const names = ['EMAIL', 'PASSWORD', 'SUBJECT', 'FACTOR_REF', 'TOTP_KEY'];
export const actions = ['preflight', 'admit-artifact', 'recover', 'publication', 'cohort', 'provision-onboard', 'sections-12-14'];
const refused = () => { throw new Error('PRACTICE_CUSTODIAN_REFUSED'); };
// Rewrite a frozen source only when the exact target occurs once; otherwise refuse.
const once = (source, before, after) => (source.split(before).length === 2 ? source.replace(before, after) : refused());
// The frozen driver's three evidence shapes. Paths carry route segments and record ids only (no query string).
// A segment is a route word or record id, or a whole readable intent id `sha256:<64 lowercase hex>` (the
// driver's intent read-back path); a colon anywhere else, a `?`, `#`, `%` or `=` never matches.
// The code field is forwarded only in an error-code shape (none, or UPPER_SNAKE segments joined by dots, at most
// 64 characters); any other value, such as a numeric one-time code, is replaced by `withheld`. A line that still
// contains any operator input is dropped.
const segment = '(?:[A-Za-z0-9_-]+|sha256:[0-9a-f]{64})';
const served = new RegExp(`^PRACTICE_HTTP method=(GET|POST|PUT|PATCH|DELETE) path=(/api/v1/${segment}(?:/${segment})*) status=(\\d{3}) code=(\\S*)$`);
const errorCode = /^(?:none|[A-Z][A-Z0-9_]*(?:\.[A-Z][A-Z0-9_]*)*)$/;
const fixedLines = new Set([
  'FIRST_SCHOOL_SMOKE_MISSING',
  'PRACTICE_DRIVER_PREFLIGHT inputs=present private_file_reads=none',
  'PRACTICE_ONBOARDING setup=complete administrator_sign_in=verified',
]);
const codeField = code => (code.length <= 64 && errorCode.test(code) ? code : 'withheld');
// Step-14 smoke evidence as the driver re-prints it: step name plus PASS status, REFUSED status and code
// (code withheld unless an error-code shape), GAP reason slug with its requirement and profile line,
// BLOCKED reason slug, or the closing verdict (PASS, FAIL, NOT_REACHED).
const step14 = /^STEP14 (?:([a-z0-9-]{1,40}) (?:(PASS status=\d{3})|REFUSED (status=\d{1,3}) code=(\S+)|(GAP [a-z0-9-]{1,80} requirement=BP-[A-Z0-9-]{1,60} profile-line=\d{1,4} (?:enabled|excluded)|BLOCKED [a-z0-9-]{1,80}))|verdict (PASS scope=[a-z0-9-]{1,80} gaps=\d{1,3}|FAIL at=[a-z0-9-]{1,40}(?: enabled-gaps=\d{1,3})?|NOT_REACHED at=[a-z0-9-]{1,40}))$/;
function evidenceShape(line) {
  const m = served.exec(line);
  if (m) return `PRACTICE_HTTP method=${m[1]} path=${m[2]} status=${m[3]} code=${codeField(m[4])}`;
  const s = step14.exec(line);
  if (s) return s[6] ? `STEP14 verdict ${s[6]}` : `STEP14 ${s[1]} ${s[2] ?? s[5] ?? `REFUSED ${s[3]} code=${codeField(s[4])}`}`;
  return fixedLines.has(line) ? line : null;
}
export function evidenceLines(stdout, values) {
  return String(stdout ?? '').split('\n').map(evidenceShape)
    .filter(line => line !== null && !values.some(value => value && line.includes(value)));
}
export function scope(source) {
  const project = /^const project = '([^']+)';$/m.exec(source)?.[1];
  const run = /^const allowedRun = '([^']+)';$/m.exec(source)?.[1];
  if (!project || !run) refused();
  return { project, run, cwd: join(run, 'repo') };
}
const moduleUrl = source => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;

export function nativeTransport() {
  return {
    read: path => readFileSync(path, 'utf8'),
    spawn: (cmd, argv, options) => spawnSync(cmd, argv, { ...options, encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'], timeout: 30 * 60 * 1000, maxBuffer: 16 * 1024 * 1024 }),
    ready: async () => {
      const input = createInterface({ input: process.stdin, output: process.stdout, terminal: false });
      try { if (await input.question('PRACTICE_CUSTODIAN_READY production_boot=required type=continue\n') !== 'continue') refused(); }
      finally { input.close(); }
    },
    out: line => process.stdout.write(`${line}\n`),
    err: line => process.stderr.write(`${line}\n`),
  };
}

export async function custodianRun(requested, t = nativeTransport(), env = process.env) {
  try {
    if (!requested.length || requested.some(a => !actions.includes(a))) refused();
    const pinned = scope(t.read(new URL('./rehearsal.mjs', import.meta.url)));
    // Static source only, never private captures or env files. The runtime image
    // has dist + pg but no scripts; send the frozen CLI modules through stdin.
    const factorSource = t.read(new URL('../../../backend/scripts/bootstrap-hosted-factor.mjs', import.meta.url));
    const grantSource = once(once(t.read(new URL('../../../backend/scripts/bootstrap-hosted-operator.mjs', import.meta.url)),
      "createRequire(import.meta.url)", "createRequire('/app/package.json')"),
      "'./bootstrap-hosted-factor.mjs'", JSON.stringify(moduleUrl(factorSource)));
    const helper = t.read(new URL('./custodian-stack.mjs', import.meta.url));
    const program = `let raw='';for await(const b of process.stdin)raw+=b;
try {
 const p=JSON.parse(raw), url=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
 const {createOperator}=await import(url(p.helper));
 const {runHostedBootstrap}=await import(url(p.grant));
 const {createRequire}=await import('node:module');const require=createRequire('/app/package.json');
 const bootstrap=(argv,env,out)=>runHostedBootstrap(argv,{env,out,err:out,
 platformOperations:()=>require('/app/dist/auth/role-grants/first-school-role.catalogue').ROLE_CAPABILITIES.platform_operator,
 releaseOwnerOperations:()=>require('/app/dist/auth/role-grants/release-owner-grant.helper').RELEASE_OWNER_OPERATIONS,
 connect:async connectionString=>{const {Client}=require('pg');const c=new Client({connectionString,connectionTimeoutMillis:10000,statement_timeout:30000});await c.connect();return {query:(s,v)=>c.query(s,v),close:()=>c.end()};}});
 const http=(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(20000),redirect:'error'});
 const counts=async(sql,values)=>{const {Client}=require('pg');const c=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:10000,statement_timeout:30000});await c.connect();
 try{await c.query('BEGIN READ ONLY');const r=await c.query(sql,values);await c.query('COMMIT');if(r.rows.length!==1)throw new Error();return r.rows[0].counts;}finally{await c.end();}};
 const account=await createOperator({http,now:()=>Date.now(),counts},process.env,bootstrap);
 process.stdout.write(JSON.stringify(account));
} catch {process.stderr.write('PRACTICE_CUSTODIAN_REFUSED\\n');process.exitCode=1;}`;
    // Minimal inherited environment: no unrelated host credentials reach Docker
    // or rehearsal. Operator values exist only in the private pipe and child env.
    const baseEnv = Object.fromEntries(['PATH', 'HOME', 'DOCKER_HOST', 'DOCKER_CONTEXT'].filter(n => env[n]).map(n => [n, env[n]]));
    const prepared = await t.spawn('docker', ['compose', '--env-file', '/dev/null', '--project-name', pinned.project,
      '--file', join(pinned.run, 'compose.json'), 'exec', '-T', 'backend', 'node', '--input-type=module', '-e', program], {
      cwd: pinned.cwd, env: baseEnv, input: JSON.stringify({ helper, grant: grantSource }) });
    if (prepared.status !== 0) refused();
    const account = JSON.parse(prepared.stdout);
    if (names.some(n => typeof account[n] !== 'string' || !account[n]) || Object.keys(account).length !== names.length) refused();
    // Explicit public input: independently observed by the custodian, never
    // inferred from generated credentials or a private capture.
    const publicInputs = env.BP_PRACTICE_SCHEMA_VARIANT_ID
      ? { BP_PRACTICE_SCHEMA_VARIANT_ID: env.BP_PRACTICE_SCHEMA_VARIANT_ID } : {};
    const childEnv = { ...baseEnv, ...publicInputs, ...Object.fromEntries(names.map(n => [`BP_PRACTICE_OPERATOR_${n}`, account[n]])) };
    t.out('PRACTICE_CUSTODIAN_PREPARED account=created factor=verified grant=confirmed');
    // Fixed: preparation refuses unless the repeat bootstrap answered exactly this refusal and the
    // read-only grant/binding/audit counts were identical before and after it (custodian-stack.mjs).
    t.out('PRACTICE_CUSTODIAN_BOOTSTRAP_REPEAT status=1 code=HOSTED_BOOTSTRAP_REFUSED counts=unchanged');
    await t.ready();
    for (const action of requested) {
      const driver = await t.spawn('node', ['deploy/selfhost/practice/rehearsal.mjs', pinned.run, action], {
        cwd: pinned.cwd, env: childEnv });
      // Child output is untrusted: only the fixed evidence shapes pass, before the status check so a
      // refused step still shows which served request failed. stderr is never forwarded.
      for (const line of evidenceLines(driver.stdout, names.map(n => account[n]))) t.out(line);
      if (driver.status !== 0) refused();
      t.out(`PRACTICE_CUSTODIAN_DRIVER action=${action} status=complete`);
    }
    return 0;
  } catch {
    // No exception text, child output, provider response or generated input.
    t.err('PRACTICE_CUSTODIAN_REFUSED');
    return 1;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await custodianRun(process.argv.slice(2));
}
