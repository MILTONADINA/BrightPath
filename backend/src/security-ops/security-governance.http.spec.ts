import 'reflect-metadata';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_GUARD, ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { GovernedFakeDb } from '../common/security-content/governed-fake-db.spec-helper';
import { SCHOOL_APPROVERS } from '../common/security-content/governed-record.helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityGovernanceModule } from './security-governance.module';
import { SECURITY_CAPABILITY_GRANTS } from './security-operations-capability.guard';
import { SecurityGovernanceAccess } from './security-governance-access.service';
import { SCHOOL_A, TENANT } from './security-ops-fake-db.spec-helper';
import { SecurityActorService } from './security-actor.service';
import { SecurityEntryProceduresController } from './security-entry-procedures.controller';
import { SecurityEntryProceduresService } from './security-entry-procedures.service';
import { SecurityRetentionPoliciesController } from './security-retention-policies.controller';
import { SecurityRetentionPoliciesService } from './security-retention-policies.service';

const DRAFTER = '30000000-0000-4000-8000-000000000001';
const APPROVER = '30000000-0000-4000-8000-000000000002';
const INTENT = '30000000-0000-4000-8000-00000000000a';
const ENTRY = '/security-ops/entry-procedures';
const RETENTION = '/security-ops/retention-policies';

const procedure = {
  intent_id: INTENT,
  reason: 'gate review',
  required_fields: ['phone'],
  retention_class: 'visitor-standard',
  day_boundary_minutes: 0,
};
const policy = {
  intent_id: INTENT,
  reason: 'counsel advice',
  record_kind: 'visitor_entry',
  retention_class: 'class-a',
  period_days: 7,
};

describe('feature 33 governed school records over HTTP', () => {
  let app: INestApplication;
  let db: GovernedFakeDb;
  let user = DRAFTER;

  beforeEach(async () => {
    db = new GovernedFakeDb();
    for (const id of [DRAFTER, APPROVER]) {
      db.seed('profiles', { id, tenant_id: TENANT, organization_id: SCHOOL_A });
    }
    const module = await Test.createTestingModule({
      controllers: [
        SecurityEntryProceduresController,
        SecurityRetentionPoliciesController,
      ],
      providers: [
        { provide: PrismaService, useValue: db.client },
        {
          provide: SCHOOL_APPROVERS,
          useValue: {
            isNamedApprover: (_s: string, _f: string, person: string) =>
              Promise.resolve(person === APPROVER),
          },
        },
        {
          provide: SECURITY_CAPABILITY_GRANTS,
          useValue: {
            grantedCapabilities: () =>
              Promise.resolve(['security.visitor.record']),
          },
        },
        SecurityActorService,
        SecurityGovernanceAccess,
        SecurityEntryProceduresService,
        SecurityRetentionPoliciesService,
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: user,
            tenant_id: TENANT,
            sessionId: 'session-1',
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
    user = DRAFTER;
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it.each([
    [ENTRY, procedure, 'procedure'],
    [RETENTION, policy, 'policy'],
  ])(
    'AC2/AC5 %s drafts, publishes by another person and reads in force',
    async (base, body, key) => {
      const draft = await http().post(`${base}/drafts`).send(body).expect(201);
      const publication = {
        intent_id: '30000000-0000-4000-8000-00000000000b',
        reason: 'approved',
      };
      const url = `${base}/drafts/${(draft.body as { id: string }).id}/publish`;
      const self = await http().post(url).send(publication).expect(403);
      expect((self.body as { error: object }).error).toMatchObject({
        code: 'SECURITY.VERSION.APPROVER_REQUIRED',
        details: { next_step: 'INVITE_AND_NAME_APPROVER' },
      });
      user = APPROVER;
      await http().post(url).send(publication).expect(201);
      await http().post(url).send(publication).expect(201);
      const query = base === RETENTION ? '?record_kind=visitor_entry' : '';
      const current = await http().get(`${base}/in-force${query}`).expect(200);
      expect(current.body).toMatchObject({
        available: true,
        [key]: { version: 1 },
      });
      for (const list of ['drafts', 'versions']) {
        const page = await http().get(
          `${base}/${list}${query && list === 'versions' ? query : ''}`,
        );
        expect(page.status).toBe(200);
        expect((page.body as { data: unknown[] }).data).toHaveLength(1);
      }
    },
  );

  it.each([
    [ENTRY, { ...procedure, required_fields: ['national_id'] }],
    [ENTRY, { ...procedure, day_boundary_minutes: 1440 }],
    [ENTRY, { ...procedure, reason: '   ' }],
    [ENTRY, { ...procedure, organization_id: SCHOOL_A }],
    [ENTRY, { ...procedure, intent_id: 'once' }],
    [RETENTION, { ...policy, period_days: 0 }],
    [RETENTION, { ...policy, record_kind: 'medical' }],
    [RETENTION, { ...policy, period_days: undefined }],
  ])('AC5 %s refuses malformed input %#', async (base, body) => {
    await http().post(`${base}/drafts`).send(body).expect(400);
    expect(db.calls.filter((c) => c.op === 'create')).toEqual([]);
  });

  it.each([
    `${ENTRY}/drafts?limit=101`,
    `${ENTRY}/versions?cursor=abc`,
    `${RETENTION}/versions`,
    `${RETENTION}/drafts?limit=0`,
    `${RETENTION}/in-force`,
  ])('AC5 refuses the query %s', async (url) => {
    await http().get(url).expect(400);
  });

  it('AC5 refuses every route in a release runtime', async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const id = INTENT;
      for (const base of [ENTRY, RETENTION]) {
        for (const call of [
          () => http().post(`${base}/drafts`).send({}),
          () => http().post(`${base}/drafts/${id}/publish`).send({}),
          () => http().get(`${base}/drafts`),
          () => http().get(`${base}/versions`),
          () => http().get(`${base}/in-force`),
        ]) {
          const refused = await call();
          expect(refused.status).toBe(503);
          expect((refused.body as { error: object }).error).toMatchObject({
            code: 'RELEASE_AUTHORITY_UNAVAILABLE',
          });
        }
      }
      expect(db.calls).toEqual([]);
    } finally {
      process.env.NODE_ENV = previous;
    }
  });

  it('boots the module refusing an unnamed request, with no grant source', async () => {
    const module = await Test.createTestingModule({
      imports: [SecurityGovernanceModule],
    })
      .overrideProvider(PrismaService)
      .useValue(db.client)
      .compile();
    // The approver port is request scoped; this request names no tenant.
    const contextId = ContextIdFactory.create();
    module.registerRequestByContextId({ user: {} }, contextId);
    const access = await module.resolve(SecurityGovernanceAccess, contextId, {
      strict: false,
    });
    const actor = { userId: APPROVER, tenantId: TENANT, schoolId: SCHOOL_A };
    await expect(
      access.requirePublisher(actor, 'security.entry_procedures'),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      access.requireCapability(actor, ['security.visitor.record']),
    ).rejects.toMatchObject({ status: 403 });
  });
});
