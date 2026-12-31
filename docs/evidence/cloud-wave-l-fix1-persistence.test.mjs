import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

// Wave l repair evidence: the production service and SQL on the committed whole
// migration chain in PGlite. Only the parent rows are synthetic. The reviewer
// answers yes: authority is proved by the jest specs, constraints are proved
// here. Constraint errors take the shape Prisma 7 gives a raw query.
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(join(root, 'backend/package.json'));
require('ts-node').register({ project: join(root, 'backend/tsconfig.json'), transpileOnly: true });
const { Prisma } = require('@prisma/client');
const platform = name => require(join(root, `backend/src/platform/${name}.ts`));
const { CataloguePublicationService } = platform('catalogue-publication.service');
const { DatabasePublicationSource } = platform('catalogue-publication-source.helper');
const { projectionFixtures, reviewed, requestFor, AUTHOR, REVIEWER, TENANT, SCHOOL } =
  platform('catalogue-publication.spec-helper');

const id = n => `10000000-0000-4000-8000-0000000000${n}`;
const SIBLING = id('07');
const OTHER_TENANT = id('08');
const OTHER_SCHOOL = id('09');
const OWN_STUDENT = id('06'); // the fixture's internalId
const OWN_STAFF = id('10');
const SIBLING_STUDENT = id('11');
const FOREIGN_STUDENT = id('12');
const SECOND_STUDENT = id('13');

function prismaShaped(error) {
  if (!/^23/.test(error.code ?? '')) return error;
  return new Prisma.PrismaClientKnownRequestError(`Raw query failed. Code: \`${error.code}\``, {
    code: 'P2010', clientVersion: 'test', meta: { driverAdapterError: { cause: { originalCode: error.code } } },
  });
}
function sqlPort(pg) {
  const run = async sql => {
    try { return await pg.query(sql.text, sql.values); } catch (error) { throw prismaShaped(error); }
  };
  return {
    $queryRaw: async sql => (await run(sql)).rows,
    $executeRaw: async sql => (await run(sql)).affectedRows ?? 0,
  };
}
const refusedWith = code => error => {
  assert.equal(error?.response?.code ?? error?.meta?.driverAdapterError?.cause?.originalCode ?? error?.code, code);
  return true;
};

test('wave l publication refusals on the real schema', { timeout: 300_000 }, async t => {
  const { db, failures } = await replayChain(join(root, 'supabase/migrations'));
  try {
    assert.deepEqual(failures, []);
    await db.exec('SET session_replication_role = replica');
    await db.query(`INSERT INTO tenants(id, name, type, slug, country_code) VALUES ($1,'Test institution','school','fix1-test','KE'),
      ($2,'Other institution','school','fix1-other','KE')`, [TENANT, OTHER_TENANT]);
    await db.query(`INSERT INTO organizations(id, tenant_id, name, type) VALUES ($1,$2,'School','school'), ($3,$2,'Sibling','school'),
      ($4,$5,'Other school','school')`, [SCHOOL, TENANT, SIBLING, OTHER_SCHOOL, OTHER_TENANT]);
    for (const [student, tenant, school] of [[OWN_STUDENT, TENANT, SCHOOL], [SECOND_STUDENT, TENANT, SCHOOL],
      [SIBLING_STUDENT, TENANT, SIBLING], [FOREIGN_STUDENT, OTHER_TENANT, OTHER_SCHOOL]])
      await db.query(`INSERT INTO students(id, tenant_id, organization_id, admission_number, first_name, last_name)
        VALUES ($1,$2,$3,$4,'Test','Learner')`, [student, tenant, school, `ADM-${student.slice(-2)}`]);
    await db.query(`INSERT INTO staff(id, tenant_id, organization_id, user_id, staff_number, employee_type, designation, gender, phone, hire_date)
      VALUES ($1,$2,$3,$4,'STF-1','teaching','Teacher','female','0000000000','2020-01-01')`, [OWN_STAFF, TENANT, SCHOOL, id('14')]);
    await db.exec('SET session_replication_role = origin');

    const prisma = { $transaction: work => db.transaction(pg => work(sqlPort(pg))) };
    const review = { isPlatformReviewer: async () => true, isInstitutionReviewer: async () => true };
    const as = (sub, tenant_id = TENANT) =>
      new CataloguePublicationService(prisma, new DatabasePublicationSource(), review, { user: { sub, tenant_id } });
    const count = async table => (await db.query(`SELECT count(*)::int AS n FROM public.${table}`)).rows[0].n;

    const draftOf = (projection, sourceRef) => {
      const { reviewerId: _r, reviewedAt: _a, reviewRef: _f, state: _s, ...draft } = reviewed(projection);
      return { ...draft, sourceRef, effectiveFrom: new Date('2000-01-01'), effectiveTo: new Date('2100-01-01') };
    };
    const requestOf = (draft, actorId) => ({ ...requestFor(reviewed(draft.projection)), sourceRef: draft.sourceRef, actorId });
    const decision = draft => ({ ...requestOf(draft, REVIEWER), decision: 'reviewed', reviewRef: 'review', reason: 'Checked' });
    async function prepare(draft) {
      await as(AUTHOR).stageSource(AUTHOR, draft);
      await as(REVIEWER).decideSource(decision(draft));
      return () => as(AUTHOR).publish(requestOf(draft, AUTHOR));
    }
    const mapping = (internalId, externalId, organizationId = SCHOOL, tenantId = TENANT) => ({
      ...projectionFixtures()[6], internalId, externalId, scope: { tenantId, organizationId },
    });
    const sourceOf = (name, ...args) => draftOf(mapping(...args), name);

    const early = await prepare(sourceOf('map-own', OWN_STUDENT, 'ext-1'));
    await t.test('a mapping on a connection that was never published is refused with a stable code', async () => {
      await assert.rejects(early(), refusedWith('CATALOGUE_CONNECTION_PUBLICATION_REQUIRED'));
      assert.equal(await count('identifier_mappings'), 0);
      assert.equal(await count('governed_school_catalogue_publications'), 0);
    });
    await (await prepare(draftOf(projectionFixtures()[4], 'connection')))();

    await t.test('a mapping for a learner of the publishing school publishes', async () => {
      await early();
      assert.equal(await count('identifier_mappings'), 1);
    });
    await t.test('a mapping for a staff member of the publishing school publishes', async () => {
      await (await prepare(sourceOf('map-staff', OWN_STAFF, 'ext-staff')))();
      assert.equal(await count('identifier_mappings'), 2);
    });
    for (const [name, internalId] of [['no record', id('99')], ['a sibling school learner', SIBLING_STUDENT],
      ["another tenant's learner", FOREIGN_STUDENT]])
      await t.test(`a mapping for ${name} is refused`, async () => {
        const before = await count('identifier_mappings');
        const publish = await prepare(sourceOf(`map-${internalId}`, internalId, `ext-${internalId}`));
        await assert.rejects(publish(), refusedWith('CATALOGUE_INTERNAL_RECORD_REQUIRED'));
        assert.equal(await count('identifier_mappings'), before);
      });

    await t.test('an overlapping external id is refused with a stable code', async () => {
      const publish = await prepare(sourceOf('map-overlap', SECOND_STUDENT, 'ext-1'));
      const before = await count('governed_school_catalogue_publications');
      await assert.rejects(publish(), refusedWith('CATALOGUE_PROJECTION_CONFLICT'));
      assert.equal(await count('governed_school_catalogue_publications'), before);
    });

    await t.test('another tenant learns nothing about a source and cannot take its key silently', async () => {
      const held = sourceOf('map-held', OWN_STUDENT, 'ext-held');
      await as(AUTHOR).stageSource(AUTHOR, held);
      const outsider = as(REVIEWER, OTHER_TENANT);
      for (const draft of [held, { ...held, sourceRef: 'no-such-source' }])
        await assert.rejects(outsider.decideSource(decision(draft)), refusedWith('CATALOGUE_SOURCE_UNAVAILABLE'));
      // Keys are scoped: another tenant's same key is its own row and touches nothing here.
      const theirs = sourceOf('map-held', FOREIGN_STUDENT, 'ext-theirs', OTHER_SCHOOL, OTHER_TENANT);
      await as(AUTHOR, OTHER_TENANT).stageSource(AUTHOR, theirs);
      const rows = (await db.query(`SELECT tenant_id, external_id FROM public.governed_school_catalogue_sources
        WHERE source_ref = 'map-held' ORDER BY external_id`)).rows;
      assert.deepEqual(rows, [{ tenant_id: TENANT, external_id: 'ext-held' }, { tenant_id: OTHER_TENANT, external_id: 'ext-theirs' }]);
    });
  } finally {
    await db.close();
  }
});
