/**
 * Feature 30 FR-073, feature 20 FR-014 / FR-015: the ticket desk is decided by
 * stored named school grants, proven on its seven routes over the real module.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  moduleOver,
  grantWorld,
  refusals,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  table,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { ItSupportModule } from './it-support.module';

jest.setTimeout(300_000);

const OTHER_PERSON = '30000000-0000-4000-8000-000000000003';
const ASSIGNEE = '30000000-0000-4000-8000-000000000004';
const OWN = '40000000-0000-4000-8000-000000000001';
const COLLEAGUES = '40000000-0000-4000-8000-000000000002';
const AT_SIBLING = '40000000-0000-4000-8000-000000000003';
const INTENT = '50000000-0000-4000-8000-000000000001';

const ticket = (id: string, overrides: Row = {}): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  requested_by: OTHER_PERSON,
  assigned_to: null,
  title: 'Projector will not start',
  description: null,
  category: 'hardware',
  priority: 'low',
  status: 'open',
  escalation_class: 'NONE',
  resolution_note: null,
  resolution_evidence_class: null,
  resolution_evidence_ref: null,
  resolved_at: null,
  version: 1,
  created_at: new Date('2026-01-01T00:00:00Z'),
  updated_at: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
});

/** The ticket table with the version increment the update helper sends. */
function ticketTable(rows: Row[]) {
  const base = table(rows);
  return {
    ...base,
    updateMany: async ({ where, data }: { where: Row; data: Row }) => {
      const version = data.version as { increment: number } | undefined;
      const hit = await base.findMany({ where });
      hit.forEach((row) =>
        Object.assign(row, data, {
          version: Number(row.version) + (version?.increment ?? 0),
        }),
      );
      return { count: hit.length };
    },
  };
}

function ticketWorld(): GrantWorld {
  const world = grantWorld({
    staff: [
      {
        id: 'staff-person',
        user_id: PERSON,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        deleted_at: null,
      },
    ],
  });
  world.db.ict_support_tickets = ticketTable([
    ticket(OWN, { requested_by: PERSON }),
    ticket(COLLEAGUES),
    ticket(AT_SIBLING, { organization_id: SIBLING }),
  ]);
  world.rows('profiles').push({
    id: ASSIGNEE,
    tenant_id: TENANT,
    status: 'active',
    archived_at: null,
  });
  return world;
}

/** The assignee: a teacher of the school who may read its tickets. */
function technician(world: GrantWorld, school = SCHOOL) {
  world.grant({
    principal_id: ASSIGNEE,
    organization_id: school,
    role: 'teacher',
    operations: [...ROLE_CAPABILITIES.teacher],
  });
  world.named('ict.ticket.read', {
    principal_id: ASSIGNEE,
    organization_id: school,
  });
}

describe('ICT ticket desk on stored named grants', () => {
  let app: INestApplication | undefined;
  let world: GrantWorld;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    world = ticketWorld();
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const server = async (user: Row = {}) => {
    app = await moduleOver(world, [ItSupportModule], user);
    return request(app.getHttpServer());
  };
  const list = async (response: { body: { data: { id: string }[] } }) =>
    response.body.data.map((row) => row.id).sort();
  const assign = async (ticketId: string) =>
    (await server()).post(`/it-support/tickets/${ticketId}/assignment`).send({
      intent_id: INTENT,
      assignee_id: ASSIGNEE,
      version: 1,
    });
  const close = async (ticketId: string) =>
    (await server()).patch(`/it-support/tickets/${ticketId}`).send({
      intent_id: INTENT,
      status: 'resolved',
      version: 1,
    });
  const impersonated = { actorSub: ASSIGNEE };

  describe('GET /it-support/capabilities', () => {
    it('answers exactly the ticket capabilities the person holds', async () => {
      world.named('ict.ticket.read');
      world.named('ict.ticket.assign');
      const answer = await (await server()).get('/it-support/capabilities');
      expect(answer.status).toBe(200);
      expect(answer.body.capabilities).toEqual([
        'ict.ticket.read',
        'ict.ticket.assign',
      ]);
    });

    it.each(refusals('ict.ticket.read'))(
      'answers nothing for %s',
      async (_case, arrange) => {
        arrange(world);
        const answer = await (await server()).get('/it-support/capabilities');
        expect(answer.status).toBe(200);
        expect(answer.body.capabilities).toEqual([]);
      },
    );

    it('never answers a capability of the other ICT modules', async () => {
      world.named('ict.service.write', { mfa_condition: 'NONE' });
      world.named('ict.integration.apply');
      const answer = await (await server()).get('/it-support/capabilities');
      expect(answer.body.capabilities).toEqual([]);
    });
  });

  describe('GET /it-support/stats', () => {
    it('counts the tickets of the granted school only', async () => {
      world.named('ict.ticket.read');
      const answer = await (await server()).get('/it-support/stats');
      expect(answer.status).toBe(200);
      expect(answer.body.openTickets).toBe(2);
    });

    it.each(refusals('ict.ticket.read'))(
      'refuses %s',
      async (_case, arrange) => {
        arrange(world);
        expect((await (await server()).get('/it-support/stats')).status).toBe(
          403,
        );
      },
    );
  });

  describe('GET /it-support/tickets', () => {
    it('adds the tickets of the granted school to the caller own', async () => {
      world.named('ict.ticket.read');
      const answer = await (await server()).get('/it-support/tickets');
      expect(answer.status).toBe(200);
      expect(await list(answer)).toEqual([OWN, COLLEAGUES]);
    });

    it.each(refusals('ict.ticket.read'))(
      'answers only the caller own tickets for %s',
      async (_case, arrange) => {
        arrange(world);
        const answer = await (await server()).get('/it-support/tickets');
        expect(await list(answer)).toEqual([OWN]);
      },
    );
  });

  describe('GET /it-support/tickets/:ticketId', () => {
    const read = async (id: string) =>
      (await server()).get(`/it-support/tickets/${id}`);

    it('admits a ticket of the granted school', async () => {
      world.named('ict.ticket.read');
      expect((await read(COLLEAGUES)).status).toBe(200);
    });

    it('answers not found for a sibling school ticket', async () => {
      world.named('ict.ticket.read');
      expect((await read(AT_SIBLING)).status).toBe(404);
    });

    it.each(refusals('ict.ticket.read'))(
      'answers not found for %s',
      async (_case, arrange) => {
        arrange(world);
        expect((await read(COLLEAGUES)).status).toBe(404);
      },
    );
  });

  describe('POST /it-support/tickets', () => {
    const create = async (user: Row = {}) =>
      (await server(user)).post('/it-support/tickets').send({
        intent_id: INTENT,
        title: 'Screen is broken',
        category: 'hardware',
        priority: 'low',
      });

    it('admits a staff member at their own school with no grant', async () => {
      const answer = await create();
      expect(answer.status).toBe(201);
      expect(world.rows('ict_support_tickets').at(-1)).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        requested_by: PERSON,
      });
    });

    /** No staff record: membership is the live staff role grant (FR-072). */
    const noStaffRecord = () => world.rows('staff').splice(0);

    it('admits a staff member by role grant who has no staff record', async () => {
      noStaffRecord();
      const answer = await create();
      expect(answer.status).toBe(201);
      expect(world.rows('ict_support_tickets').at(-1)).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        requested_by: PERSON,
      });
    });

    it.each<[string, () => unknown]>([
      [
        'an ended role grant',
        () => (world.rows('access_grants')[0].effective_to = new Date(0)),
      ],
      [
        'a revoked role grant',
        () => world.revoke(world.rows('access_grants')[0]),
      ],
      [
        'a role grant of another tenant',
        () => (world.rows('access_grants')[0].tenant_id = OTHER_TENANT),
      ],
      [
        'role grants at two schools, so no one school is theirs',
        () =>
          world.grant({
            organization_id: SIBLING,
            role: 'teacher',
            operations: [...ROLE_CAPABILITIES.teacher],
          }),
      ],
    ])('refuses, with no staff record, %s', async (_case, arrange) => {
      noStaffRecord();
      arrange();
      expect((await create()).status).toBe(403);
      expect(world.rows('ict_support_tickets')).toHaveLength(3);
    });

    it('refuses an impersonated session', async () => {
      expect((await create(impersonated)).status).toBe(403);
      expect(world.rows('ict_support_tickets')).toHaveLength(3);
    });
  });

  describe('POST /it-support/tickets/:ticketId/assignment', () => {
    it('admits a holder of ict.ticket.assign', async () => {
      technician(world);
      world.named('ict.ticket.assign');
      expect((await assign(COLLEAGUES)).status).toBe(201);
    });

    it('answers not found for a sibling school ticket', async () => {
      technician(world, SIBLING);
      world.named('ict.ticket.assign');
      expect((await assign(AT_SIBLING)).status).toBe(404);
    });

    it('refuses an assignee without a grant for that school', async () => {
      technician(world, SIBLING);
      world.named('ict.ticket.assign');
      expect((await assign(COLLEAGUES)).status).toBe(409);
    });

    it.each(refusals('ict.ticket.assign'))(
      'answers not found for %s',
      async (_case, arrange) => {
        technician(world);
        arrange(world);
        expect((await assign(COLLEAGUES)).status).toBe(404);
        expect(world.rows('ict_support_tickets')[1].assigned_to).toBeNull();
      },
    );
  });

  describe('PATCH /it-support/tickets/:ticketId', () => {
    it('admits a holder of ict.ticket.close', async () => {
      world.named('ict.ticket.close');
      expect((await close(COLLEAGUES)).status).toBe(200);
    });

    it('answers not found for a sibling school ticket', async () => {
      world.named('ict.ticket.close');
      expect((await close(AT_SIBLING)).status).toBe(404);
    });

    it.each(refusals('ict.ticket.close'))(
      'answers not found for %s',
      async (_case, arrange) => {
        arrange(world);
        expect((await close(COLLEAGUES)).status).toBe(404);
        expect(world.rows('ict_support_tickets')[1].status).toBe('open');
      },
    );
  });

  it('refuses an impersonated session on a granted read before any read', async () => {
    world.named('ict.ticket.read');
    const answer = await (
      await server(impersonated)
    ).get('/it-support/tickets');
    expect(answer.status).toBe(403);
  });

  it('decides nothing from a grant of another tenant holder', async () => {
    world.named('ict.ticket.read', {
      tenant_id: OTHER_TENANT,
      principal_id: PERSON,
    });
    const answer = await (
      await server()
    ).get(`/it-support/tickets/${COLLEAGUES}`);
    expect(answer.status).toBe(404);
  });
});
