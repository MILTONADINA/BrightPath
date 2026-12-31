import { randomUUID } from 'node:crypto';
import {
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  ADMIN,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  at,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { GuardianReviewController } from './guardian-review.controller';
import { GuardianReviewService } from './guardian-review.service';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV as flag } from './learner-relationship-live-set.helper';

describe('P3-34 guardian decisions', () => {
  let app: INestApplication;
  const prior = process.env[flag];
  const url = `/identity/schools/${SCHOOL}/guardian-reviews`;
  const id = randomUUID();
  const proposal = {
    relationship_id: id,
    expected_version: 1,
    intent_id: randomUUID(),
    reason: 'age_dispute',
    evidence: 'School record reviewed',
  };
  const decision = {
    ...proposal,
    intent_id: randomUUID(),
    proposal_id: proposal.intent_id,
  };
  let session = { sub: PERSON, tenant_id: TENANT, actorSub: '' };
  const w = world();
  const row = {
    id,
    version: 1,
    organization_id: SCHOOL,
    purpose: 'guardian',
    state: 'active',
    effective_from: at(-1),
    effective_to: null,
    guardian: 'Guardian A',
    learner: 'Learner A',
    guardian_id: randomUUID(),
    learner_profile: randomUUID(),
  };
  const append = jest.fn((_entry: { data: Record<string, unknown> }) =>
    Promise.resolve(),
  );
  const outbox = jest.fn();
  const priorVersion = jest.fn();
  let pending = false;
  const read = jest.fn((sql: { text: string; values: unknown[] }) => {
    expect(sql.values).toEqual(expect.arrayContaining([SCHOOL, TENANT]));
    return Promise.resolve([
      {
        ...row,
        ...(pending
          ? {
              proposal_id: proposal.intent_id,
              proposer: PERSON,
              reason: proposal.reason,
              evidence: proposal.evidence,
            }
          : {}),
      },
    ]);
  });
  beforeAll(async () => {
    process.env[flag] = 'on';
    w.db.user_roles.rows.length = 0;
    for (const principal_id of [PERSON, OTHER]) {
      w.seed({ principal_id, role: 'teacher' });
      w.nominated({
        principal_id,
        operations: ['school.named_approver.guardian_review'],
      });
    }
    const original = w.db.$queryRaw.bind(w.db);
    const tx = Object.assign(w.db, auditFactsTableFake(), {
      learner_relationships: {
        findFirst: jest.fn().mockResolvedValue(row),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      learner_relationship_versions: {
        findFirst: priorVersion,
        create: append,
      },
      learner_relationship_outbox: { create: outbox },
    });
    const query = jest.fn((sql: { text: string; values: unknown[] }) =>
      sql.text?.includes('FROM public.learner_relationships')
        ? read(sql)
        : original(sql),
    );
    Object.assign(tx, { $queryRaw: query });
    const mod = await Test.createTestingModule({
      controllers: [GuardianReviewController],
      providers: [
        GuardianReviewService,
        NamedApproverService,
        { provide: PrismaService, useValue: w.prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(ctx: ExecutionContext) {
          ctx.switchToHttp().getRequest<{ user: typeof session }>().user =
            session;
          return true;
        },
      })
      .compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });
  afterAll(async () => {
    if (prior === undefined) delete process.env[flag];
    else process.env[flag] = prior;
    await app?.close();
  });
  beforeEach(() => {
    session = { sub: PERSON, tenant_id: TENANT, actorSub: '' };
    pending = false;
    read.mockClear();
  });
  it.each(['grant', 'tenant', 'school', 'support'])(
    'AC2 denies wrong %s before reading relationships',
    async (kind) => {
      if (kind === 'grant') session.sub = ADMIN;
      if (kind === 'tenant') session.tenant_id = FOREIGN;
      if (kind === 'support') session.actorSub = OTHER;
      const target = kind === 'school' ? url.replace(SCHOOL, SIBLING) : url;
      await request(app.getHttpServer()).get(target).expect(403);
      await request(app.getHttpServer())
        .post(target)
        .send(proposal)
        .expect(403);
      expect(read).not.toHaveBeenCalled();
    },
  );
  it('AC3 refuses a second session of the same proposer', async () => {
    pending = true;
    await request(app.getHttpServer()).post(url).send(decision).expect(403);
    expect(append).not.toHaveBeenCalled();
  });
  it('AC2 refuses stale or unapproved changes', async () => {
    await request(app.getHttpServer())
      .post(url)
      .send({ ...proposal, reason: 'adult' })
      .expect(400);
    await request(app.getHttpServer())
      .post(url)
      .send({ ...proposal, expected_version: 2 })
      .expect(409);
    expect(append).not.toHaveBeenCalled();
  });
  it('AC1 names the pair, proposes, then commits a hold with a distinct reviewer once', async () => {
    const client = request(app.getHttpServer());
    const page = await client.get(url).expect(200);
    expect(page.body).toMatchObject({
      items: [{ guardian: row.guardian, learner: row.learner }],
    });
    await client.post(url).send(proposal).expect(200, { outcome: 'pending' });
    expect(append).not.toHaveBeenCalled();
    pending = true;
    session.sub = OTHER;
    await client.post(url).send(decision).expect(200, { outcome: 'disputed' });
    expect(append).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version: 2,
        actor_id: OTHER,
        state: 'disputed',
        evidence_ref: proposal.intent_id,
      }),
    });
    priorVersion.mockResolvedValue(append.mock.calls[0][0].data);
    await client.post(url).send(decision).expect(200, { outcome: 'disputed' });
    expect(outbox).toHaveBeenCalledTimes(1);
  });
});
