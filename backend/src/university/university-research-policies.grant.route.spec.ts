import { Server } from 'node:http';
/**
 * Feature 77 FR-029 / FR-030 (J092 supervision rules, J093 capstone rules),
 * over HTTP: the real UniversityModule with its real guards and services over
 * stored access_grants rows. The person holds no role grant for research
 * policy and no user_roles row. Only the session is stubbed.
 */
import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import request = require('supertest');
import {
  moduleOver,
  PERSON,
  refusals,
  type GrantWorld,
  type Row,
  SCHOOL,
  TENANT,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { approverWorld } from './research-policy-world.spec-helper';
import { policyColumns } from './examination-policies/policy-columns.helper';
import { policyValues } from './examination-policies/policy-values.helper';
import { values } from './examination-policies/policy-test.spec-helper';
import { UniversityModule } from './university.module';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({}),
}));
const DRAFT = 'university.research_policy.draft';
const PUBLISH = 'university.research_policy.publish';
const PROGRAMME = '30000000-0000-4000-8000-000000000077';
const ROOT = '/university/governance/research-policies';
const FAMILIES = ['supervision_rules', 'capstone_rules'] as const;

/** The validation the deployed application applies, dates included. */
@Module({
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
class Validation {}

function world(): GrantWorld {
  const built = approverWorld([]);
  return built;
}

const body = (family: (typeof FAMILIES)[number]) => ({
  organization_id: SCHOOL,
  programme_id: PROGRAMME,
  intent_id: '60000000-0000-4000-8000-000000000077',
  reason: 'institution review',
  evidence: [{ reference: 'minutes-1', provenance: 'institution committee' }],
  valid_from: '2099-01-01T00:00:00Z',
  values: values[family],
});

async function post(
  built: GrantWorld,
  path: string,
  sent: object,
  user: Row = {},
) {
  const app = await moduleOver(built, [UniversityModule, Validation], {
    sessionId: 'session-1',
    ...user,
  });
  try {
    const server: unknown = app.getHttpServer();
    if (!(server instanceof Server)) throw new Error('HTTP server required');
    return await request(server).post(`${ROOT}/${path}`).send(sent);
  } finally {
    await app.close();
  }
}

describe.each(FAMILIES)('research policy drafting: %s', (family) => {
  it('admits a holder of the stored draft grant and stores typed values', async () => {
    const built = world();
    built.named(DRAFT);

    const answer = await post(built, `${family}/drafts`, body(family));

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ family, state: 'draft', version: 1 });
    const [event] = built.rows('research_policy_events');
    expect(event).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      actor_id: PERSON,
      ...policyColumns(policyValues(family, values[family])),
    });
    expect(event).toMatchObject({
      tenant_id: TENANT,
      evidence_references: ['minutes-1'],
      evidence_provenances: ['institution committee'],
    });
  });

  it.each(refusals(DRAFT))('refuses %s', async (_name, arrange) => {
    const built = world();
    arrange(built);

    const answer = await post(built, `${family}/drafts`, body(family));

    expect([403, 404]).toContain(answer.status);
    expect(built.rows('research_policy_events')).toEqual([]);
  });

  it('refuses publication by the drafter grant alone', async () => {
    const built = world();
    built.named(DRAFT);

    const answer = await post(built, `${family}/publications`, {
      ...body(family),
      draft_id: '50000000-0000-4000-8000-000000000077',
    });

    expect(answer.status).toBe(403);
    expect(built.rows('research_policy_events')).toEqual([]);
  });

  it('refuses a publish grant holder the school has not named', async () => {
    const built = world();
    built.named(PUBLISH);

    const answer = await post(
      built,
      `${family}/publications`,
      { ...body(family), draft_id: '50000000-0000-4000-8000-000000000077' },
      { aal: 'aal2', amr: [{ method: 'totp' }] },
    );

    expect(answer.status).toBe(403);
    expect(built.rows('research_policy_events')).toEqual([]);
  });
});
