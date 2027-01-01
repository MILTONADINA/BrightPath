/**
 * Feature 91 FR-017 over HTTP: the competency rule and outcome invalidation
 * request routes. The admitted caller is a ROLE-LABEL case (user_roles row);
 * the grant-only case waits for staff admission.
 */
import {
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  PERSON,
  SCHOOL,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';
import { roleWorld } from '../common/tenancy/G3.3.approver-kit.spec-helper';
import { SESSION_ID } from '../common/tenancy/G3.3.row-kit.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import * as assurance from '../auth/mfa-session-proof.helper';
import { TvetGovernedProducersService } from './competency/tvet-governed-producers.service';
import { TvetModule } from './tvet.module';

const ID = '20000000-0000-4000-8000-000000000001';
const FAMILIES = [
  ['tvet/competency-rule-requests', 'competency_rule_versions'],
  ['tvet/outcome-invalidation-requests', 'competency_outcome_invalidations'],
] as const;
const base = {
  intent_id: ID,
  organization_id: SCHOOL,
  reason: 'Source seen',
  evidence_ref: 'evidence-1',
};
const DRAFT = {
  'tvet/competency-rule-requests': {
    ...base,
    effective_from: '2027-01-01T00:00:00Z',
    programme_id: ID,
    rule_key: 'rule-1',
    base_version: 0,
    certification_rule_version_id: ID,
    accreditor_ref: 'authority-1',
    mapping_evidence_ref: 'mapping-1',
    definition: { components: [] },
  },
  'tvet/outcome-invalidation-requests': {
    ...base,
    effective_from: '2027-01-01T00:00:00Z',
    outcome_id: ID,
    expected_rule_version_id: ID,
  },
};

describe('J160 and J162 request routes', () => {
  let app: INestApplication;
  const service = {
    submit: jest.fn(),
    review: jest.fn(),
    requests: jest.fn(),
  };
  const proof = jest.spyOn(assurance, 'loadSessionAssurance');
  // Live user_roles rows read by the real RolesGuard.
  const roles: Record<string, unknown>[] = [];

  beforeAll(async () => {
    const controllers = (
      Reflect.getMetadata('controllers', TvetModule) as Array<new () => object>
    ).filter((type) =>
      FAMILIES.some(
        ([path]) => Reflect.getMetadata('path', type) === (path as string),
      ),
    );
    const moduleRef = await Test.createTestingModule({
      controllers,
      providers: [
        { provide: TvetGovernedProducersService, useValue: service },
        { provide: PrismaService, useValue: roleWorld(roles) },
      ],
    })
      .useMocker(() => ({}))
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: PERSON,
            userId: PERSON,
            tenant_id: TENANT,
            sessionId: SESSION_ID,
            organizationScope: { tenantWide: true, organizationIds: [] },
          };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    const row = {
      id: ID,
      family: 'competency_rule_versions',
      author_id: ID,
      payload: {},
      request_digest: 'd',
      decision: null,
      review_id: null,
    };
    service.submit.mockReset().mockResolvedValue(row);
    service.requests
      .mockReset()
      .mockResolvedValue({ data: [row], next_cursor: null });
    service.review
      .mockReset()
      .mockResolvedValue({ id: ID, submission_id: ID, decision: 'approve' });
    proof.mockReset();
    assured(false);
    roles.splice(0, roles.length, {
      user_id: PERSON,
      tenant_id: TENANT,
      role: 'admin',
      organization_id: SCHOOL,
    });
  });
  const http = () => request(app.getHttpServer() as never);
  const assured = (elevated: boolean) =>
    proof.mockResolvedValue({
      elevation: elevated ? ({} as never) : null,
    } as never);

  it.each(FAMILIES)(
    'AC-J160-R1 %s stores the draft under the session author',
    async (path, family) => {
      await http().post(`/${path}`).send(DRAFT[path]).expect(201);
      expect(service.submit).toHaveBeenCalledWith(
        TENANT,
        SCHOOL,
        {
          family,
          input: expect.objectContaining({
            authorId: PERSON,
            intentId: ID,
          }) as unknown,
        },
        expect.anything(),
      );
    },
  );

  it.each(FAMILIES)(
    'AC-J160-R2 %s lists its own family',
    async (path, family) => {
      const response = await http()
        .get(`/${path}?organization_id=${SCHOOL}`)
        .expect(200);
      expect(response.body).not.toHaveProperty('data.0.request_digest');
      expect(service.requests.mock.calls[0][2]).toBe(family);
    },
  );

  it.each(FAMILIES)(
    'AC-J160-R3 %s refuses a decision without a proven factor, before the service',
    async (path) => {
      assured(false);
      const response = await http()
        .post(`/${path}/${ID}/review`)
        .send({ ...base, decision: 'approve' });
      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({ code: 'MFA_REQUIRED' });
      expect(service.review).not.toHaveBeenCalled();
    },
  );

  it.each(FAMILIES)(
    'AC-J160-R5 %s refuses a person with no role row',
    async (path) => {
      roles.splice(0, roles.length);
      await http().post(`/${path}`).send(DRAFT[path]).expect(403);
      expect(service.submit).not.toHaveBeenCalled();
    },
  );

  it.each(FAMILIES)(
    'AC-J160-R4 %s decides with a proven factor',
    async (path, family) => {
      assured(true);
      await http()
        .post(`/${path}/${ID}/review`)
        .send({ ...base, decision: 'approve' })
        .expect(200);
      expect(service.review.mock.calls[0][4]).toBe(family);
    },
  );
});
