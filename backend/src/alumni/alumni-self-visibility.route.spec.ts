/**
 * J181 / alumni.self.field_visibility.list over HTTP, with the real
 * controllers, services, role guard and error filter. Stand-ins: the identity
 * step, the alumnus login port and the database. The shipped build keeps the
 * subject surface closed; the cases that admit hold that switch open and prove
 * only what lies behind it.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import * as capabilities from '../common/capabilities/alumni-profile-consent.capabilities';
import { EncryptionService } from '../common/encryption.service';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { PrismaService } from '../prisma/prisma.service';
import { ALUMNI_CONSENT_PORTS } from './alumni-consent-context.helper';
import { AlumniSelfConsentController } from './alumni-self-consent.controller';
import { AlumniSelfConsentService } from './alumni-self-consent.service';
import { AlumniSelfVisibilityController } from './alumni-self-visibility.controller';
import { AlumniSelfVisibilityService } from './alumni-self-visibility.service';

const TENANT = '00000000-0000-4000-8000-00000000000a';
const SCHOOL = '00000000-0000-4000-8000-0000000000c1';
const PERSON = '00000000-0000-4000-8000-0000000000d1';
const ALUMNUS = '00000000-0000-4000-8000-0000000000a1';

describe('alumni.self.field_visibility.list over HTTP', () => {
  let app: INestApplication;
  let support = false;
  let bound = true;
  const findFirst = jest.fn();
  const findMany = jest.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        AlumniSelfConsentController,
        AlumniSelfVisibilityController,
      ],
      providers: [
        AlumniSelfConsentService,
        AlumniSelfVisibilityService,
        { provide: AuditService, useValue: {} },
        { provide: EncryptionService, useValue: {} },
        {
          provide: PrismaService,
          useValue: {
            alumni: { findFirst },
            alumni_field_visibility_grants: { findMany },
          },
        },
        {
          provide: ALUMNI_CONSENT_PORTS,
          useValue: {
            resolveSubject: () =>
              Promise.resolve(
                bound ? { alumniId: ALUMNUS, adult: true } : null,
              ),
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: PERSON,
            tenant_id: TENANT,
            ...(support && { impersonationSessionId: 'session' }),
          };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(() => app.close());

  beforeEach(() => {
    support = false;
    bound = true;
    findFirst.mockReset().mockResolvedValue({
      id: ALUMNUS,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      identity_version: 1,
    });
    findMany.mockReset().mockResolvedValue([
      {
        alumni_id: ALUMNUS,
        field: 'EMPLOYER',
        purpose: 'DIRECTORY',
        audience: 'STAFF',
        version: 2,
        window_start: new Date('2020-01-01T00:00:00Z'),
        window_end: new Date('2999-01-01T00:00:00Z'),
        revoked_at: new Date('2021-01-01T00:00:00Z'),
      },
    ]);
  });

  afterEach(() => jest.restoreAllMocks());

  const read = () =>
    request(app.getHttpServer() as never).get('/alumni/me/visibility');
  const openSurface = () =>
    jest
      .spyOn(capabilities, 'assertAlumniSubjectSurfaceEnabled')
      .mockImplementation(() => undefined);
  const noRead = () => {
    expect(findFirst).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  };

  it('answers NOT_FOUND before any read in the shipped build', async () => {
    const res = await read().expect(404);
    expect(res.body).toMatchObject({ error: { code: 'NOT_FOUND' } });
    noRead();
  });

  it('reads only the caller own grants, with tenant and school', async () => {
    openSurface();
    const res = await read().expect(200);
    expect(res.body).toEqual({
      data: [
        {
          field: 'EMPLOYER',
          purpose: 'DIRECTORY',
          audience: 'STAFF',
          state: 'WITHDRAWN',
          version: 2,
          window_end: null,
        },
      ],
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ALUMNUS, tenant_id: TENANT },
      }),
    );
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: { in: [SCHOOL] },
          alumni_id: { in: [ALUMNUS] },
        },
      }),
    );
  });

  it('refuses a login with no bound alumnus', async () => {
    openSurface();
    bound = false;
    await read().expect(404);
    noRead();
  });

  it('refuses a support session, even with the surface open', async () => {
    openSurface();
    support = true;
    await read().expect(404);
    noRead();
  });
});
