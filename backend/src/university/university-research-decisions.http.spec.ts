/**
 * Feature 77 FR-031 / FR-032 through the real routes: the stored school grant
 * opens, the school-named approver decides, nobody decides about themselves.
 */
import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { approverOperation } from '../approver-grants/approver-families';
import {
  IDS,
  researchGovernanceWorld,
} from './research-governance-world.spec-helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({}),
}));

const RECORD = 'university.research_decision.record';
const READ = 'university.research_decision.read';
const PANELS = approverOperation('university.research_panels');
const CAPABILITIES = approverOperation('university.research_capabilities');
const BASE = 'research-decisions';
const DAY = 86_400_000;
const soon = () => new Date(Date.now() + 60_000).toISOString();
const later = () => new Date(Date.now() + 90 * DAY).toISOString();

let world: Awaited<ReturnType<typeof researchGovernanceWorld>>;
let approver: string;
let subject: string;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
beforeEach(async () => {
  world = await researchGovernanceWorld();
  approver = world.person('approver', [RECORD, READ, PANELS, CAPABILITIES]);
  world.person('unnamed', [RECORD, READ]);
  world.person('nogrant', [PANELS, CAPABILITIES]);
  subject = world.person('subject');
});
afterEach(async () => world.app.close());

const body = (over: Record<string, unknown> = {}) => ({
  organization_id: IDS.school,
  subject_user_id: subject,
  intent_id: randomUUID(),
  reason: 'recorded by the school',
  evidence: 'minute 4',
  provenance: 'committee register',
  valid_from: soon(),
  valid_to: later(),
  ...over,
});
const appointment = (over: Record<string, unknown> = {}) =>
  body({ project_id: IDS.project, ...over });
const issue = (over: Record<string, unknown> = {}) =>
  body({ capability: 'research.ethics.approve', ...over });

const KINDS = [
  ['appointments', 'endings', appointment],
  ['capability-issues', 'capability-revocations', issue],
] as const;

it.each(KINDS)(
  '%s: the named approver records it and ends it at once through %s',
  async (begin, end, make) => {
    const request = make();
    const made = await world.post('approver', `${BASE}/${begin}`, request);
    expect({ status: made.status, body: made.body }).toMatchObject({
      status: 200,
    });
    const scheduled = new Date(Date.now() + 30 * DAY).toISOString();
    const ended = await world.post(
      'approver',
      `${BASE}/${end}`,
      make({
        supersedes_id: made.body.id,
        valid_from: scheduled,
        valid_to: request.valid_to,
      }),
    );
    expect(ended.status).toBe(200);
    // FR-031: stored with the server clock, not the date the request named.
    expect(Date.parse(ended.body.valid_from)).toBeLessThanOrEqual(Date.now());
    const action = begin === 'appointments' ? 'appoint' : 'issue';
    await world
      .get(
        'approver',
        `${BASE}/current?organization_id=${IDS.school}&resource_id=${made.body.resource_id}&action=${action}`,
      )
      .expect(404);
  },
);

it.each(KINDS)(
  '%s and %s refuse a decision about oneself',
  async (begin, end, make) => {
    for (const [route, over] of [
      [begin, {}],
      [end, { supersedes_id: randomUUID() }],
    ] as const) {
      const answer = await world.post(
        'approver',
        `${BASE}/${route}`,
        make({ ...over, subject_user_id: approver }),
      );
      expect(answer.status).toBe(403);
      expect(JSON.stringify(answer.body)).toContain(
        'RESEARCH_GOVERNANCE_SELF_DECISION',
      );
    }
    expect(world.rows('research_governance_decisions')).toHaveLength(0);
  },
);

it('refuses a holder of the grant whom the school has not named, and a named person without the grant', async () => {
  const unnamed = await world.post(
    'unnamed',
    `${BASE}/appointments`,
    appointment(),
  );
  expect(unnamed.status).toBe(403);
  expect(JSON.stringify(unnamed.body)).toContain('APPROVER');
  await world
    .post('nogrant', `${BASE}/appointments`, appointment())
    .expect(403);
  await world
    .post(
      'approver',
      `${BASE}/appointments`,
      appointment({ organization_id: IDS.sibling }),
    )
    .expect(404);
  expect(world.rows('research_governance_decisions')).toHaveLength(0);
});

it('lists what was recorded with names, and marks it ended after the ending', async () => {
  const request = appointment();
  const made = await world.post('approver', `${BASE}/appointments`, request);
  const list = () =>
    world.get('approver', `${BASE}?organization_id=${IDS.school}`);
  const before = await list();
  expect(before.status).toBe(200);
  expect(before.body.items).toEqual([
    expect.objectContaining({
      id: made.body.id,
      subject_name: 'subject',
      project_title: 'Soil study',
      ended: false,
    }),
  ]);
  await world.post(
    'approver',
    `${BASE}/endings`,
    appointment({ supersedes_id: made.body.id, valid_to: request.valid_to }),
  );
  const after = await list();
  expect(after.body.items).toHaveLength(1);
  expect(after.body.items[0].ended).toBe(true);
  await world
    .get('unnamed', `${BASE}?organization_id=${IDS.school}`)
    .expect(403);
  await world
    .get('nogrant', `${BASE}?organization_id=${IDS.school}`)
    .expect(403);
});

it('offers the school projects and staff to choose from, never the caller', async () => {
  world.person('elsewhere', [], IDS.sibling);
  const choices = (as: string, kind: string) =>
    world.get(as, `${BASE}/choices?organization_id=${IDS.school}&kind=${kind}`);
  const projects = await choices('approver', 'project');
  expect(projects.body.items).toEqual([
    { id: IDS.project, label: 'Soil study' },
  ]);
  const people = await choices('approver', 'person');
  const ids = people.body.items.map((item: { id: string }) => item.id);
  expect(ids).toContain(subject);
  expect(ids).not.toContain(approver);
  expect(people.body.items).toHaveLength(3);
  await choices('unnamed', 'person').expect(403);
  await choices('nogrant', 'person').expect(403);
});

it('feature-30 FR-026: the database clock decides what is backdated and what is current', async () => {
  const prisma = world.app.get(PrismaService);
  const clockAhead = (days: number) =>
    jest.spyOn(prisma, '$queryRaw').mockImplementation((() =>
      Promise.resolve([
        {
          epoch_ms: Date.now() + days * DAY,
          isolation: 'read committed',
        },
      ])) as never);

  const made = await world.post(
    'approver',
    `${BASE}/appointments`,
    appointment(),
  );
  expect(made.status).toBe(200);
  const current = () =>
    world.get(
      'approver',
      `${BASE}/current?organization_id=${IDS.school}&resource_id=${made.body.resource_id}&action=appoint`,
    );
  await current().expect(404);

  clockAhead(1);
  const late = await world.post(
    'approver',
    `${BASE}/appointments`,
    appointment(),
  );
  expect(late.status).toBe(409);
  expect(JSON.stringify(late.body)).toContain(
    'RESEARCH_GOVERNANCE_BACKDATE_REFUSED',
  );
  await current().expect(200);
  clockAhead(200);
  await current().expect(404);
});
