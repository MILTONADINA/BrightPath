// Test support for platform-pricing.app.repo-contract.test.ts. The committed
// migration chain is replayed into PGlite and served over the PostgreSQL wire
// so the built application reads it with its own PrismaService. Jest cannot
// load PGlite, so this runs as a child process. It prints one JSON line with the
// port and the seeded ids, then serves until stdin closes.
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const require = createRequire(new URL('../../package.json', import.meta.url));
const viaDev = createRequire(
  createRequire(require.resolve('prisma/package.json')).resolve('@prisma/dev'),
);
const { PGLiteSocketServer } = await import(
  pathToFileURL(viaDev.resolve('@electric-sql/pglite-socket')).href
);

const { db, failures } = await replayChain(
  fileURLToPath(new URL('../../../supabase/migrations', import.meta.url)),
);
if (failures.length) throw new Error(JSON.stringify(failures));
await db.exec(
  "SET TIME ZONE 'UTC'; ALTER DATABASE postgres SET timezone TO 'UTC';",
);

async function person(tenant = null) {
  const id = randomUUID();
  const email = `${id}@test.invalid`;
  await db.query('INSERT INTO auth.users(id,email) VALUES ($1,$2)', [
    id,
    email,
  ]);
  await db.query(
    "INSERT INTO public.profiles(id,status,tenant_id) VALUES ($1,'active',$2) ON CONFLICT (id) DO UPDATE SET status='active'",
    [id, tenant],
  );
  await db.query(
    "INSERT INTO public.users(id,email,first_name,last_name,updated_at,tenant_id) VALUES ($1,$2,'Test','Person',now(),$3) ON CONFLICT (id) DO NOTHING",
    [id, email, tenant],
  );
  return id;
}

// A completed second-factor challenge of exactly one provider session.
async function elevate(userId, sessionId) {
  const factor = randomUUID();
  await db.query(
    "INSERT INTO auth.mfa_factors(id,user_id,factor_type,status) VALUES ($1,$2,'totp','verified')",
    [factor, userId],
  );
  await db.query(
    'INSERT INTO public.bff_session_principals(user_id,epoch) VALUES ($1,0) ON CONFLICT (user_id) DO NOTHING',
    [userId],
  );
  await db.query(
    'INSERT INTO public.auth_mfa_elevations(subject_user_id,provider_session_id,factor_id,principal_epoch,elevated_at) VALUES ($1,$2,$3,0,clock_timestamp())',
    [userId, sessionId, factor],
  );
}

// The operator chain: an access_grants row only, never a user_roles row.
async function operator() {
  const id = await person();
  await db.query(
    `INSERT INTO public.access_grants(scope_kind,principal_id,operations,effective_from,status,granted_by,
       intent_id,request_digest,grant_key,role)
     VALUES ('PLATFORM',$1,ARRAY['saas.catalog.manage','saas.catalog.approve'],now() - interval '1 day','ACTIVE',$5,$2,$3,$4,'platform_operator')`,
    [
      id,
      randomUUID(),
      'a'.repeat(64),
      randomUUID().replaceAll('-', '').padEnd(64, '0'),
      randomUUID(),
    ],
  );
  await elevate(id, `session-${id}`);
  return id;
}

const tenantId = randomUUID();
const organizationId = randomUUID();
await db.query(
  "INSERT INTO public.tenants(id,name,type,slug,country_code,currency) VALUES ($1,'Test','school',$1::uuid::text,'KE','KES')",
  [tenantId],
);
// An organization and its school profile commit together (ADR-006).
const schoolId = await db.transaction(async (tx) => {
  await tx.query(
    "INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Test school','school')",
    [organizationId, tenantId],
  );
  const { rows } = await tx.query(
    "INSERT INTO public.schools(tenant_id,organization_id,name) VALUES ($1,$2,'Test school') RETURNING id",
    [tenantId, organizationId],
  );
  return rows[0].id;
});
// An archived sibling school of the same tenant. Archiving leaves enrolments
// open, so its two learners stay current.
const siblingOrganizationId = randomUUID();
await db.transaction(async (tx) => {
  await tx.query(
    "INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Archived school','school')",
    [siblingOrganizationId, tenantId],
  );
  await tx.query(
    "INSERT INTO public.schools(tenant_id,organization_id,name,archived_at) VALUES ($1,$2,'Archived school',now())",
    [tenantId, siblingOrganizationId],
  );
});
// Current enrolments, without the academic graph above them: three at the
// offered school and two at the archived sibling.
await db.exec('SET session_replication_role = replica');
for (const learnerSchool of [
  organizationId,
  organizationId,
  organizationId,
  siblingOrganizationId,
  siblingOrganizationId,
]) {
  const studentId = randomUUID();
  await db.query(
    "INSERT INTO public.students(id,tenant_id,organization_id,admission_number,first_name,last_name) VALUES ($1,$2,$3,$1::uuid::text,'T','T')",
    [studentId, tenantId, learnerSchool],
  );
  await db.query(
    "INSERT INTO public.student_enrollments(tenant_id,student_id,academic_year_id,grade_level_id,class_section_id,status,enrollment_date) VALUES ($1,$2,$3,$4,$5,'enrolled',current_date)",
    [tenantId, studentId, randomUUID(), randomUUID(), randomUUID()],
  );
}
await db.exec('SET session_replication_role = origin');

// The tenant pays, so the subscription gate lets its account reach the routes.
await db.query(
  "INSERT INTO public.tenant_subscription(tenant_id,status,current_period_start,current_period_end) VALUES ($1,'active',now() - interval '1 day',now() + interval '30 days')",
  [tenantId],
);

// A school account of that tenant: signed in, second factor done, no grant.
const schoolUser = await person(tenantId);
await elevate(schoolUser, `session-${schoolUser}`);

const seeded = {
  drafter: await operator(),
  approver: await operator(),
  schoolUser,
  tenantId,
  schoolId,
};

const server = new PGLiteSocketServer({
  db,
  port: 0,
  host: '127.0.0.1',
  maxConnections: 10,
});
await server.start();
const port = Number(String(server.getServerConn()).split(':').pop());
process.stdout.write(`${JSON.stringify({ port, ...seeded })}\n`);
process.stdin.resume();
process.stdin.on('end', async () => {
  await server.stop();
  process.exit(0);
});
