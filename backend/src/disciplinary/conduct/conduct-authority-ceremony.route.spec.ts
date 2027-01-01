/**
 * Feature 60 FR-026: the six ceremony routes answer in a runtime that is not
 * release-restricted, to the school-named person only. The release admission
 * guard is in the chain; only the database client and the session are doubles.
 */
import {
  ExecutionContext,
  INestApplication,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ACTOR,
  prepare,
  RECIPIENT,
  SCHOOL,
  TENANT,
  uid,
  type Kind,
} from './conduct-authority-db.spec-helper';
import { ConductAuthorityController } from './conduct-authority.controller';
import { ConductPurposeGrantService } from './conduct-purpose-grant.service';
import { ConductSafetyAssignmentController } from './conduct-safety-assignment.controller';
import { ConductSafetyAssignmentService } from './conduct-safety-assignment.service';

const OTHER_SCHOOL = uid(30);
const ROUTES: [Kind, string][] = [
  ['purpose.issue', 'purpose-grants'],
  ['purpose.renew', `purpose-grants/${uid(20)}/renewals`],
  ['purpose.withdraw', `purpose-grants/${uid(20)}/withdrawals`],
  ['safety.appoint', 'safety-assignments'],
  ['safety.revoke', `safety-assignments/${uid(20)}/revocations`],
  ['safety.reinstate', `safety-assignments/${uid(20)}/reinstatements`],
];

describe('conduct ceremony routes (FR-026)', () => {
  let app: INestApplication;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => app.close());

  async function setUp(kind: Kind) {
    const w = prepare(kind);
    // Grant-only: stored grants and no role label, for caller and recipient.
    w.db.tables.user_roles = [];
    for (const id of [ACTOR, RECIPIENT]) {
      w.db.seed('access_grants', {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        principal_id: id,
        scope_kind: 'SCHOOL',
        role: 'teacher',
        status: 'ACTIVE',
        operations: [],
        purposes: [],
        effective_from: new Date(0),
        effective_to: null,
        mfa_condition: 'NONE',
        version: 1,
      });
    }
    const caller: Record<string, unknown> = { sub: ACTOR, tenant_id: TENANT };
    const module = await Test.createTestingModule({
      controllers: [
        ConductAuthorityController,
        ConductSafetyAssignmentController,
      ],
      providers: [
        ConductPurposeGrantService,
        ConductSafetyAssignmentService,
        NamedApproverService,
        { provide: PrismaService, useValue: w.db.client() },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            ...caller,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useLogger(false);
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.useGlobalGuards(new ReleaseAdmissionGuard(new Reflector()));
    await app.init();
    return { w, caller };
  }

  const body = (kind: Kind, input: object): Record<string, unknown> => {
    if (kind === 'purpose.issue')
      return {
        ...input,
        principal_id: RECIPIENT,
        partition: 'witness',
        expires_at: new Date(Date.now() + 86_400_000).toISOString(),
      };
    if (kind === 'purpose.renew')
      return {
        ...input,
        expires_at: new Date(Date.now() + 86_400_000).toISOString(),
      };
    if (kind === 'safety.appoint')
      return {
        ...input,
        principal_id: RECIPIENT,
        capability: 'conduct_safety_authority',
      };
    return { ...input };
  };
  const post = (path: string, payload: object) =>
    request(app.getHttpServer())
      .post(`/disciplinary/conduct/${path}`)
      .send(payload);

  it.each(ROUTES)('%s admits the school-named person', async (kind, path) => {
    const { w } = await setUp(kind);
    const result = await post(path, body(kind, w.input));
    // FR-028: a purpose grant needs a second person, so one alone is refused.
    const oneStep = kind === 'purpose.issue' || kind === 'purpose.renew';
    expect(result.status).toBe(oneStep ? 403 : 201);
    expect(w.db.rows('conduct_authority_events')).toHaveLength(oneStep ? 0 : 1);
  });

  it.each(ROUTES)('%s refuses a person not named', async (kind, path) => {
    const { w, caller } = await setUp(kind);
    caller.sub = RECIPIENT;
    const result = await post(path, body(kind, w.input));
    expect(result.status).toBe(403);
    expect(w.db.rows('conduct_authority_events')).toEqual([]);
  });

  it.each(ROUTES)('%s refuses another school', async (kind, path) => {
    const { w } = await setUp(kind);
    const result = await post(path, {
      ...body(kind, w.input),
      organization_id: OTHER_SCHOOL,
    });
    expect([403, 404]).toContain(result.status);
    expect(result.body.code).not.toBe('RELEASE.OPERATION.DISABLED');
    expect(w.db.rows('conduct_authority_events')).toEqual([]);
  });

  it.each(ROUTES)('%s refuses a support session', async (kind, path) => {
    const { w, caller } = await setUp(kind);
    caller.actorSub = uid(50);
    const result = await post(path, body(kind, w.input));
    expect(result.status).toBe(403);
    expect(w.db.rows('conduct_authority_events')).toEqual([]);
  });
});
