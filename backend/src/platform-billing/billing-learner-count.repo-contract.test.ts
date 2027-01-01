/**
 * P8 67 on the whole migration chain (PGlite): who is counted at the first
 * moment of a period. Foreign keys and triggers are off for the seed only.
 */
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { startChainDb } from '../enrolment-read/enrolment-read-db.spec-helper';
import { countActiveLearnersAt } from './billing-learner-count.adapter';
import type { BillingSql } from './billing-database';

const CUTOFF = '2026-03-01T00:00:00.000Z';

describe('P8 67 learner count from enrolment memberships', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let client: Client;
  let sql: BillingSql;
  const tenant = randomUUID();
  const school = randomUUID();

  beforeAll(async () => {
    db = await startChainDb();
    await db.prisma.$disconnect();
    client = new Client({ connectionString: db.connectionString });
    await client.connect();
    sql = {
      query: (text, values = []) => client.query(text, [...values]),
    };
    await client.query('SET session_replication_role = replica');
  }, 600_000);

  afterAll(async () => {
    await client?.end();
    await db?.stop();
  });

  async function member(
    over: {
      learner?: string;
      from?: string;
      endedAt?: string;
      deletedAt?: string;
      school?: string;
      tenant?: string;
    } = {},
  ) {
    const learner = over.learner ?? randomUUID();
    const [t, o] = [over.tenant ?? tenant, over.school ?? school];
    const id = randomUUID();
    await client.query(
      `INSERT INTO public.students
         (id, tenant_id, organization_id, admission_number, first_name, last_name, deleted_at)
       VALUES ($1,$2,$3,$4,'Test','Learner',$5) ON CONFLICT (id) DO NOTHING`,
      [learner, t, o, learner.slice(0, 20), over.deletedAt ?? null],
    );
    await client.query(
      `INSERT INTO public.enrolment_memberships
         (id, tenant_id, organization_id, learner_id, cohort_version_id,
          calendar_version_id, effective_from, prerequisite_record_id,
          intent_id, request_digest, created_by)
       VALUES ($1,$2,$3,$4,gen_random_uuid(),gen_random_uuid(),$5,
         gen_random_uuid(),gen_random_uuid(),$6,gen_random_uuid())`,
      [id, t, o, learner, over.from ?? '2026-01-05', 'a'.repeat(64)],
    );
    if (over.endedAt)
      await client.query(
        `INSERT INTO public.enrolment_membership_ends
           (tenant_id, organization_id, membership_id, ended_on, effective_at,
            reason_code, intent_id, request_digest, actor_id)
         VALUES ($1,$2,$3,$4,$5,'VOLUNTARY',gen_random_uuid(),$6,gen_random_uuid())`,
        [t, o, id, over.endedAt.slice(0, 10), over.endedAt, 'a'.repeat(64)],
      );
    return learner;
  }

  it('counts distinct learners who are members at that moment', async () => {
    expect(await countActiveLearnersAt(sql, tenant, school, CUTOFF)).toBe(0);
    const twice = await member();
    await member({ learner: twice });
    await member({ from: '2026-03-01' });
    await member({ endedAt: '2026-03-02T00:00:00.000Z' });
    await member({ deletedAt: '2026-04-01T00:00:00.000Z' });
    // Not counted: starts later, ended by then, deleted by then, elsewhere.
    await member({ from: '2026-03-02' });
    await member({ endedAt: CUTOFF });
    await member({ deletedAt: '2026-02-01T00:00:00.000Z' });
    await member({ school: randomUUID() });
    await member({ tenant: randomUUID() });
    expect(await countActiveLearnersAt(sql, tenant, school, CUTOFF)).toBe(4);
  });
});
