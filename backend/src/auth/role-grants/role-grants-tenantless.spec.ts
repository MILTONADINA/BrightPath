import {
  type INestApplication,
  type ExecutionContext,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RoleGrantsController } from './role-grants.controller';
import { RoleGrantsService } from './role-grants.service';
import { SupabaseGuard } from '../supabase.guard';
import { RecentReauthGuard } from '../recent-reauth.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.runtime';
import { PurposeElevationVerifier } from '../web-credentials/purpose-elevation.helper';

// Authentication is the test boundary; the controller and step-up guard are real.
jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { headers: { cookie?: string } }) =>
    req.headers.cookie === 'session=opaque',
}));

const id = '11111111-1111-4111-8111-111111111111';
const routes = [
  '/access/role-grants/platform',
  `/access/role-grants/platform/${id}/revocations`,
];

describe('tenantless platform operator HTTP step-up without a platform elevation', () => {
  let app: INestApplication;
  const issuePlatform = jest.fn();
  const revokePlatform = jest.fn();
  const proof = jest.fn();
  const factors = jest.fn();
  const decide = jest.fn();

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [RoleGrantsController],
      providers: [
        RecentReauthGuard,
        {
          provide: RoleGrantsService,
          useValue: { issuePlatform, revokePlatform },
        },
        {
          provide: PrismaService,
          useValue: { session_reauth_proofs: { findFirst: proof } },
        },
        {
          provide: WEB_CEREMONIES_RUNTIME,
          useValue: {
            context: {
              policy: { sessionHandle: () => 'opaque' },
              store: {
                load: async () => ({
                  binding: {
                    userId: id,
                    tenantId: null,
                    sessionId: 's',
                    generation: 1,
                  },
                }),
              },
              crypto: { digestHandle: () => 'digest' },
            },
            purposeElevation: new PurposeElevationVerifier({
              bindings: { active: factors },
              elevations: { decide },
            }),
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          ctx.switchToHttp().getRequest().user = {
            sub: id,
            userId: id,
            tenant_id: null,
            sessionId: 's',
            role: 'platform_operator',
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(() => {
    jest.clearAllMocks();
    factors.mockResolvedValue([]);
  });

  it.each(routes)(
    'Bearer POST %s returns exactly the existing 401 before data/effects',
    async (route) => {
      const response = await request(app.getHttpServer())
        .post(route)
        .set('Authorization', 'Bearer fixture')
        .send({});
      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        statusCode: 401,
        message: 'Recent re-authentication required',
        error: 'Unauthorized',
      });
      expect(issuePlatform).not.toHaveBeenCalled();
      expect(revokePlatform).not.toHaveBeenCalled();
      expect(proof).not.toHaveBeenCalled();
    },
  );
  it.each(routes)(
    'BFF POST %s without a live platform elevation returns typed 403, never data/effects',
    async (route) => {
      const response = await request(app.getHttpServer())
        .post(route)
        .set('Cookie', 'session=opaque')
        .send({});
      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        code: 'AUTH.ELEVATION.REQUIRED',
        message: 'Confirm your password and authenticator code to continue.',
        details: null,
      });
      expect(issuePlatform).not.toHaveBeenCalled();
      expect(revokePlatform).not.toHaveBeenCalled();
      expect(decide).not.toHaveBeenCalled();
      expect(proof).not.toHaveBeenCalled();
    },
  );
});
