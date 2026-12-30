// Learner count (feature 93 BOR-1, BOR-2) on the replayed migration chain. No
// application environment or hosted I/O. Prints one JSON object of
// observations; the jest file judges them.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
require('ts-node/register/transpile-only');
const {
  EnrolmentStoreLearnerCount,
} = require('./billing-learner-count.reader.ts');
const { PgBillingDatabase } = require('./billing-database.ts');

const input = JSON.parse(
  await new Promise((resolve) => {
    let text = '';
    process.stdin.on('data', (chunk) => {
      text += chunk;
    });
    process.stdin.on('end', () => resolve(text));
  }),
);
const { replayChain } = await import(pathToFileURL(input.replayScript).href);
const { db, failures } = await replayChain(input.migrations);
const reader = new EnrolmentStoreLearnerCount(
  new PgBillingDatabase({
    connect: async () => ({
      query: (text, values = []) => db.query(text, values),
      release: () => {},
    }),
  }),
);
// Reader inputs only: foreign keys and write-path triggers are not under test.
await db.query(`SET session_replication_role = replica`);
let serial = 0;
const uuid = () =>
  `${String(++serial).padStart(8, '0')}-0000-4000-8000-000000000000`;
const CUTOFF = '2026-03-01T00:00:00.000Z';

async function school(tenantId = uuid()) {
  const schoolId = uuid();
  await db.query(
    `INSERT INTO public.tenants(id,name,type,slug,country_code)
     VALUES ($1,$2,'school',$2,'KE') ON CONFLICT DO NOTHING`,
    [tenantId, `t-${tenantId}`],
  );
  await db.query(
    `INSERT INTO public.organizations(id,tenant_id,name,type)
     VALUES ($1,$2,'School','school')`,
    [schoolId, tenantId],
  );
  return { tenantId, schoolId };
}
async function learner(s, { status = 'active', deleted = null } = {}) {
  const id = uuid();
  await db.query(
    `INSERT INTO public.students(id,tenant_id,organization_id,admission_number,
       first_name,last_name,current_status,deleted_at)
     VALUES ($1,$2,$3,$4,'Test','Learner',$5,$6)`,
    [id, s.tenantId, s.schoolId, `adm-${id}`, status, deleted],
  );
  return id;
}
async function enrol(s, studentId, o = {}) {
  await db.query(
    `INSERT INTO public.student_enrollments(tenant_id,student_id,academic_year_id,
       grade_level_id,class_section_id,status,enrollment_date,completion_date,deleted_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      o.tenantId ?? s.tenantId,
      studentId,
      uuid(),
      uuid(),
      uuid(),
      o.status ?? 'enrolled',
      o.from ?? '2026-01-05',
      o.to ?? null,
      o.deleted ?? null,
    ],
  );
}
const member = (s, studentId, from = '2026-01-05') =>
  db.query(
    `INSERT INTO public.enrolment_memberships(tenant_id,organization_id,learner_id,
       cohort_version_id,calendar_version_id,effective_from,prerequisite_record_id,
       intent_id,request_digest,created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      s.tenantId,
      s.schoolId,
      studentId,
      uuid(),
      uuid(),
      from,
      uuid(),
      uuid(),
      'a'.repeat(64),
      uuid(),
    ],
  );
const program = (s, studentId) =>
  db.query(
    `INSERT INTO public.student_program_enrollments(tenant_id,student_id,program_id,
       admission_year,expected_completion_year,registration_number,created_at)
     VALUES ($1,$2,$3,2026,2029,$4,'2026-01-05T00:00:00Z')`,
    [s.tenantId, studentId, uuid(), uuid()],
  );
const tertiary = (s) =>
  db.query(
    `INSERT INTO public.tertiary_enrolments(tenant_id,organization_id,case_id,
       learner_ref,state,enrolled_by,intent_id)
     VALUES ($1,$2,$3,'ref','COMMITTED',$4,$5)`,
    [s.tenantId, s.schoolId, uuid(), uuid(), uuid()],
  );
const observe = async (s, cutoff = CUTOFF) => {
  try {
    return await reader.count(s, cutoff);
  } catch (error) {
    return { refused: error.code ?? error.message };
  }
};

const out = { chainFailures: failures.length };

// BOR-AC1, AC2
const home = await school();
const sibling = await school(home.tenantId);
const foreign = await school();
const twice = await learner(home);
await enrol(home, twice);
await enrol(home, twice);
await enrol(home, await learner(home), { to: '2026-04-01' });
await enrol(home, await learner(home), { from: '2026-03-01' });
await enrol(home, await learner(home, { deleted: '2026-02-01T00:00:00Z' }));
await enrol(home, await learner(home, { status: 'withdrawn' }));
await enrol(home, await learner(home), { status: 'withdrawn' });
await enrol(home, await learner(home), { from: '2026-03-02' });
await enrol(home, await learner(home), { to: '2026-03-01' });
await enrol(home, await learner(home), { deleted: '2026-02-01T00:00:00Z' });
await learner(home);
await enrol(home, await learner(home), { tenantId: foreign.tenantId });
await enrol(sibling, await learner(sibling));
await enrol(foreign, await learner(foreign));
// A learner also held by a membership is judged by the enrolment row.
await member(home, twice);
out.counted = await observe(home);
out.repeat = await observe(home);
out.sibling = await observe(sibling);
out.empty = await observe(await school());

// BOR-AC3: each unsettled record refuses the whole count.
const unsettled = async (seed) => {
  const s = await school();
  await enrol(s, await learner(s));
  await seed(s);
  return observe(s);
};
out.legacyActive = await unsettled(async (s) =>
  enrol(s, await learner(s), { status: 'active' }),
);
out.membershipOnly = await unsettled(async (s) => member(s, await learner(s)));
out.programOnly = await unsettled(async (s) => program(s, await learner(s)));
out.tertiary = await unsettled(tertiary);
out.futureMembership = await unsettled(async (s) =>
  member(s, await learner(s), '2026-03-02'),
);

// BOR-AC4
out.foreignSchool = await observe({
  tenantId: foreign.tenantId,
  schoolId: home.schoolId,
});

// BOR-AC5
const growing = await school();
await enrol(growing, await learner(growing));
await enrol(growing, await learner(growing), { from: '2026-04-10' });
out.thisPeriod = await observe(growing);
out.nextPeriod = await observe(growing, '2026-05-01T00:00:00.000Z');

console.log(`COUNT ${JSON.stringify(out)}`);
await db.close();
