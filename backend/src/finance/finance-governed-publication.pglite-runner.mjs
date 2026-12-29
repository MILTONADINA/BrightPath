// J175/J196: one publication through the HTTP route, run in a child process by
// finance-governed-publication.repo-contract.test.ts (jest cannot load PGlite).
// Real: controller, its guards, service, SupabaseStrategy, validation pipe and
// PrismaService over the whole migration chain in PGlite. The token is signed
// by a throwaway key served as the issuer's JWKS. The writers hold only
// access_grants rows (FR-035-AC-6): their named capabilities are issued by the
// product's grant writer (feature 30 FR-080). Seeded by SQL: people, staff and
// administrator role grants, and each session's proved second factor.
import assert from 'node:assert/strict';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const item = process.argv[2];
assert.ok(['J175', 'J196'].includes(item), 'item must be J175 or J196');
const backend = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const repository = resolve(backend, '..');
// Relative specifiers, so gate [36] can follow what this runner executes.
const require = createRequire(import.meta.url);
require('reflect-metadata');
require('ts-node/register/transpile-only');

const { replayChain } = await import(
  pathToFileURL(join(repository, 'scripts/lib/pglite-whole-chain-replay.mjs'))
    .href
);
const { db, failures } = await replayChain(
  join(repository, 'supabase/migrations'),
);
assert.deepEqual(failures, []);
await db.exec(
  "SET TIME ZONE 'UTC'; ALTER DATABASE postgres SET timezone TO 'UTC';",
);
// pglite-socket is a dependency of the `prisma` CLI package, resolved from there.
const viaPrisma = createRequire(require.resolve('prisma/package.json'));
const viaDev = createRequire(viaPrisma.resolve('@prisma/dev'));
const { PGLiteSocketServer } = await import(
  pathToFileURL(viaDev.resolve('@electric-sql/pglite-socket')).href
);
const socket = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1' });
await socket.start();
const databasePort = String(socket.getServerConn()).split(':').pop();

const keys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const jwk = {
  ...keys.publicKey.export({ format: 'jwk' }),
  kid: 'proof-key',
  alg: 'ES256',
  use: 'sig',
};
const issuer = createServer((request, response) => {
  response.writeHead(
    request.url === '/auth/v1/.well-known/jwks.json' ? 200 : 404,
    { 'content-type': 'application/json' },
  );
  response.end(JSON.stringify({ keys: [jwk] }));
});
await new Promise((done) => issuer.listen(0, '127.0.0.1', done));
const issuerUrl = `http://127.0.0.1:${issuer.address().port}`;
for (const name of [
  'SUPABASE_JWT_SECRET',
  'VITE_SUPABASE_URL',
  'AUTH_JWKS_VALIDATION',
  'VERCEL',
])
  delete process.env[name];
Object.assign(process.env, {
  NODE_ENV: 'test',
  SUPABASE_URL: issuerUrl,
  DATABASE_URL: `postgresql://postgres@127.0.0.1:${databasePort}/postgres`,
  PG_POOL_MAX: '1',
});

const { Logger, Module } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const { PassportModule } = require('@nestjs/passport');
const { sign } = require('jsonwebtoken');
const {
  FinanceGovernanceController,
} = require('./finance-governance.controller.ts');
const { FinanceGovernanceService } = require('./finance-governance.service.ts');
const { PrismaService } = require('../prisma/prisma.service.ts');
const { SupabaseStrategy } = require('../auth/supabase.strategy.ts');
const {
  BrightPathValidationPipe,
} = require('../common/validation/brightpath-validation.pipe.ts');
const {
  grantCapability,
} = require('../school-capability-grants/school-capability-grants.lifecycle.helper.ts');
const {
  ROLE_CAPABILITIES,
} = require('../auth/role-grants/first-school-role.catalogue.ts');

// No module in the product registers this controller at the pinned base, so
// this one declares the real classes with nothing overridden.
class PublicationModule {}
Module({
  imports: [PassportModule],
  controllers: [FinanceGovernanceController],
  providers: [PrismaService, SupabaseStrategy, FinanceGovernanceService],
})(PublicationModule);

const tenant = randomUUID();
const school = randomUUID();
const [drafter, approver, administrator, labelled] = [
  randomUUID(),
  randomUUID(),
  randomUUID(),
  randomUUID(),
];
const sessions = new Map(
  [drafter, approver, labelled].map((id) => [id, randomUUID()]),
);
await db.query(
  'INSERT INTO tenants(id,name,type,slug,country_code,currency,timezone,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
  [
    tenant,
    'Publication proof',
    'school',
    'finance-publication-proof',
    'KE',
    'KES',
    'Africa/Nairobi',
    'active',
  ],
);
await db.transaction(async (tx) => {
  await tx.query(
    'INSERT INTO organizations(id,tenant_id,name,type) VALUES ($1,$2,$3,$4)',
    [school, tenant, 'Proof leaf', 'school'],
  );
  await tx.query(
    'INSERT INTO schools(tenant_id,organization_id,name,type,level) VALUES ($1,$2,$3,$4,$5)',
    [tenant, school, 'Proof leaf', 'k12', 'primary'],
  );
});
for (const [index, id] of [
  drafter,
  approver,
  administrator,
  labelled,
].entries()) {
  const email = `publication-${index}@example.test`;
  await db.query('INSERT INTO auth.users(id) VALUES ($1)', [id]);
  await db.query(
    'INSERT INTO public.users(id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING',
    [id, tenant, email, 'Synthetic', 'Principal'],
  );
  await db.query(
    "INSERT INTO profiles(id,tenant_id,organization_id,status) VALUES ($1,$2,$3,'active') ON CONFLICT (id) DO UPDATE SET tenant_id=excluded.tenant_id, organization_id=excluded.organization_id, status=excluded.status",
    [id, tenant, school],
  );
}
// The label-only principal: the finance role row and no grant of any kind.
await db.query(
  'INSERT INTO user_roles(user_id,tenant_id,organization_id,role) VALUES ($1,$2,$3,$4)',
  [labelled, tenant, school, 'finance'],
);

/** A live staff role grant: what makes a person a member of the school. */
async function roleGrant(principal, role) {
  await db.query(
    "INSERT INTO access_grants(id,tenant_id,organization_id,scope_kind,principal_id,operations,status,effective_from,granted_by,intent_id,request_digest,grant_key,role,mfa_condition) VALUES ($1,$2,$3,'SCHOOL',$4,$5,'ACTIVE',$6,$7,$8,$9,$10,$11,$12)",
    [
      randomUUID(),
      tenant,
      school,
      principal,
      [...ROLE_CAPABILITIES[role]],
      new Date(Date.now() - 60_000),
      randomUUID(),
      randomUUID(),
      'digest-proof',
      `proof-${randomUUID()}`,
      role,
      role === 'teacher' ? 'NONE' : 'REQUIRED',
    ],
  );
}
await roleGrant(administrator, 'school_administrator');
await roleGrant(drafter, 'teacher');
await roleGrant(approver, 'teacher');

/** The provider-verified second factor of one signed-in session. */
async function proveSecondFactor(principal) {
  await db.query(
    'INSERT INTO bff_session_principals(user_id) VALUES ($1) ON CONFLICT DO NOTHING',
    [principal],
  );
  await db.query(
    'INSERT INTO auth_mfa_elevations(subject_user_id,provider_session_id,factor_id,principal_epoch) VALUES ($1,$2,$3,0)',
    [principal, sessions.get(principal), randomUUID()],
  );
}

const app = await NestFactory.create(PublicationModule, { logger: ['error'] });
app.useGlobalPipes(new BrightPathValidationPipe());
app.setGlobalPrefix('api/v1');
await app.listen(0, '127.0.0.1');
const base = `${await app.getUrl()}/api/v1/finance/governance`;

function bearer(principal) {
  return `Bearer ${sign(
    { role: 'authenticated', session_id: sessions.get(principal) },
    keys.privateKey,
    {
      algorithm: 'ES256',
      keyid: 'proof-key',
      subject: principal,
      audience: 'authenticated',
      issuer: `${issuerUrl}/auth/v1`,
      expiresIn: '5m',
    },
  )}`;
}
async function answerOf(response) {
  return { status: response.status, body: await response.json() };
}
async function post(principal, path, body) {
  return answerOf(
    await fetch(`${base}/${path}`, {
      method: 'POST',
      headers: {
        authorization: bearer(principal),
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    }),
  );
}
async function get(principal, path) {
  return answerOf(
    await fetch(`${base}/${path}`, {
      headers: { authorization: bearer(principal) },
    }),
  );
}
const created = (answer) => {
  assert.equal(answer.status, 201, JSON.stringify(answer.body));
  return answer.body;
};
const inMinutes = (minutes) =>
  new Date(Date.now() + minutes * 60_000).toISOString();

const content = {
  J175: {
    purpose_ref: 'school-purpose-1',
    currency: 'KES',
    custody_ref: 'school-custody-1',
    retirement_rule_ref: 'school-retirement-1',
  },
  J196: {
    operation: 'PROMPT',
    provider: 'stripe',
    product_version: 'school-version-1',
    account_ref: 'school-account-1',
    environment: 'SANDBOX',
    country: 'KE',
    currency: 'KES',
    custody_ref: 'school-custody-2',
    retirement_rule_ref: 'school-retirement-2',
    evidence_state: 'CLEAR',
  },
}[item];
const [family, policyFamily] =
  item === 'J175' ? ['FUND', 'FUND_POLICY'] : ['PROVIDER', 'PROVIDER_POLICY'];
const draftBody = (kind, subject, value) => ({
  organization_id: school,
  family: kind,
  subject_ref: subject,
  content: value,
  intent_id: randomUUID(),
});
const publicationBody = (draft, from, to) => ({
  organization_id: school,
  intent_id: randomUUID(),
  draft_id: draft.id,
  expected_previous_id: null,
  event_kind: 'PUBLISH',
  effective_from: from,
  effective_to: to,
  reason: 'school-reason-1',
  evidence_ref: 'school-evidence-1',
  provenance_ref: 'school-provenance-1',
});

try {
  const policyBody = () =>
    draftBody(policyFamily, 'policy', { rules: [content] });
  const refusedWith = async (principal, code, message) => {
    const answer = await post(principal, 'drafts', policyBody());
    assert.equal(answer.status, 403, JSON.stringify(answer.body));
    assert.equal(answer.body.code, code);
    if (message) assert.equal(answer.body.message, message);
  };
  const NO_GRANT = 'An institution-named grant is required.';
  // A role label admits nobody, proved second factor or not.
  await proveSecondFactor(labelled);
  await refusedWith(labelled, 'OPERATION.NOT_PERMITTED', NO_GRANT);
  await refusedWith(drafter, 'OPERATION.NOT_PERMITTED', NO_GRANT);
  console.log(`${item} before the grant is stored: 403 for label and member`);

  const prisma = app.get(PrismaService);
  const issue = (personId, duty) =>
    Promise.all(
      [family, policyFamily].map((kind) =>
        grantCapability(
          prisma,
          {
            tenantId: tenant,
            principalId: administrator,
            impersonated: false,
            mfaVerified: true,
          },
          {
            organizationId: school,
            capability: `finance.governance.${kind.toLowerCase()}.${duty}`,
            personId,
            intentId: randomUUID(),
            effectiveTo: new Date(Date.now() + 86_400_000),
            reason: 'Appointed by the head of school',
          },
        ),
      ),
    );
  await issue(drafter, 'draft');
  await issue(approver, 'publish');
  await refusedWith(drafter, 'SECURITY.STEP_UP.REQUIRED');
  console.log(`${item} grant without a second factor: 403 step-up`);
  await proveSecondFactor(drafter);
  await proveSecondFactor(approver);

  const policyDraft = created(
    await post(
      drafter,
      'drafts',
      draftBody(policyFamily, 'policy', { rules: [content] }),
    ),
  );
  const policy = created(
    await post(
      approver,
      'publications',
      publicationBody(policyDraft, inMinutes(1), inMinutes(2880)),
    ),
  );
  const draft = created(
    await post(
      drafter,
      'drafts',
      draftBody(family, `${family.toLowerCase()}-1`, content),
    ),
  );
  const version = created(
    await post(
      approver,
      'publications',
      publicationBody(draft, inMinutes(2), inMinutes(1440)),
    ),
  );
  assert.equal(version.policy_version_id, policy.id);

  const listed = await get(drafter, 'drafts');
  assert.equal(listed.status, 200, JSON.stringify(listed.body));
  assert.equal(listed.body.meta.total, 2);
  const unlisted = await get(labelled, 'drafts');
  assert.equal(unlisted.status, 403, JSON.stringify(unlisted.body));
  const labels = await db.query(
    'SELECT 1 FROM user_roles WHERE user_id = ANY($1::uuid[]) LIMIT 1',
    [[drafter, approver]],
  );
  assert.equal(labels.rows.length, 0);

  const stored =
    item === 'J175'
      ? (
          await db.query(
            'SELECT * FROM restricted_funds WHERE tenant_id=$1 LIMIT 2',
            [tenant],
          )
        ).rows
      : (
          await db.query(
            'SELECT * FROM provider_operation_decisions WHERE tenant_id=$1 LIMIT 2',
            [tenant],
          )
        ).rows;
  assert.equal(stored.length, 1);
  const [row] = stored;
  assert.equal(row.organization_id, school);
  assert.equal(row.created_by, approver);
  assert.equal(row.governance_version_id, version.id);
  assert.equal(row.currency, 'KES');
  if (item === 'J175') {
    assert.equal(row.id, version.fund_id);
    assert.equal(row.purpose_ref, content.purpose_ref);
    assert.equal(row.status, 'ACTIVE');
  } else {
    assert.equal(row.id, version.provider_decision_id);
    for (const field of [
      'operation',
      'provider',
      'product_version',
      'account_ref',
      'environment',
      'country',
    ])
      assert.equal(row[field], content[field], field);
    assert.equal(row.family, 'MONEY');
  }
  console.log(
    `${item} route publication: PASS 201 version=${version.version} and one stored ${item === 'J175' ? 'restricted fund' : 'provider operation decision'}`,
  );
} finally {
  await app.close();
  // Stopping the socket drops the pool's idle client; that is teardown, not a finding.
  Logger.overrideLogger(false);
  await socket.stop();
  await db.close();
  issuer.close();
}
