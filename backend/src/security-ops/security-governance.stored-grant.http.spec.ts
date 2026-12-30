/**
 * J129 / J131 (feature 33 FR-029, FR-030; feature 30 FR-073): the governed
 * record routes through the SHIPPED module bindings. Only the database and the
 * session are replaced: the capability comes from a stored named school grant,
 * the publisher from a stored approver nomination, and no `user_roles` row
 * exists for anyone.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import {
  grantWorld,
  moduleOver,
  PERSON,
  refusals,
  SCHOOL,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { SecurityGovernanceModule } from './security-governance.module';

const APPROVER = '30000000-0000-4000-8000-000000000009';
const intent = (n: number) => `40000000-0000-4000-8000-00000000000${n}`;

const RECORDS = [
  {
    name: 'J129 entry procedure',
    base: '/security-ops/entry-procedures',
    family: 'security.entry_procedures',
    capability: 'security.visitor.record',
    body: {
      intent_id: intent(1),
      reason: 'gate review',
      required_fields: ['phone'],
      retention_class: 'visitor-standard',
      day_boundary_minutes: 0,
    },
    query: '',
  },
  {
    name: 'J131 retention policy',
    base: '/security-ops/retention-policies',
    family: 'security.retention_policy',
    capability: 'security.visitor.record',
    body: {
      intent_id: intent(2),
      reason: 'counsel advice',
      record_kind: 'visitor_entry',
      retention_class: 'class-a',
      period_days: 7,
    },
    query: '?record_kind=visitor_entry',
  },
] as const;

/** PERSON and APPROVER are staff of SCHOOL; neither holds anything else yet. */
function world(): GrantWorld {
  const profile = (id: string): Row => ({
    id,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    status: 'active',
    archived_at: null,
  });
  const w = grantWorld({ profiles: [profile(PERSON), profile(APPROVER)] });
  w.db.$queryRaw = () =>
    Promise.resolve([{ epoch_ms: Date.now(), isolation: 'read committed' }]);
  w.grant({ principal_id: APPROVER, role: 'teacher' });
  return w;
}

describe.each(RECORDS)('$name by stored grant only', (record) => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const as = async (w: GrantWorld, sub: string) => {
    await app?.close();
    app = await moduleOver(w, [SecurityGovernanceModule], { sub });
    return request(app.getHttpServer());
  };

  it('a named grant drafts and the named approver publishes it', async () => {
    const w = world();
    w.named(record.capability);
    w.named(approverOperation(record.family), {
      principal_id: APPROVER,
      granted_by: PERSON,
    });
    const drafter = await as(w, PERSON);
    const draft = await drafter
      .post(`${record.base}/drafts`)
      .send(record.body)
      .expect(201);
    const url = `${record.base}/drafts/${(draft.body as { id: string }).id}/publish`;
    const publication = { intent_id: intent(3), reason: 'approved' };
    await drafter.post(url).send(publication).expect(403);

    const approver = await as(w, APPROVER);
    await approver.post(url).send(publication).expect(201);
    const current = await approver
      .get(`${record.base}/in-force${record.query}`)
      .expect(200);
    expect(current.body).toMatchObject({ available: true });
    expect(w.rows('user_roles')).toEqual([]);
  });

  it.each(refusals(record.capability))(
    'refuses a draft for %s',
    async (_label, arrange) => {
      const w = world();
      arrange(w);
      const drafter = await as(w, PERSON);
      const refused = await drafter
        .post(`${record.base}/drafts`)
        .send(record.body)
        .expect(403);
      expect(refused.body).toMatchObject({
        code: 'SECURITY.CAPABILITY.REQUIRED',
      });
    },
  );
});
