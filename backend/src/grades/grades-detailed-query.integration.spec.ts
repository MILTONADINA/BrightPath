import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { GradesController } from './grades.controller';
import { GradesOwnershipService } from './grades-ownership.service';
import { GradesService } from './grades.service';

/**
 * INV-CONTRACT-009: every query key GET grades/student/:studentId/detailed
 * publishes must survive the ONE global pipe (the class app-setup installs),
 * and a key it does not publish must still be refused before the handler.
 */
const STUDENT = '11111111-1111-4111-8111-111111111111';
const TERM = '22222222-2222-4222-8222-222222222222';
const findByStudent = jest.fn().mockResolvedValue({ data: [], meta: {} });

describe('GET /grades/student/:studentId/detailed query contract', () => {
  let app: INestApplication;
  const get = () =>
    request(app.getHttpServer()).get(
      `/api/v1/grades/student/${STUDENT}/detailed`,
    );

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [GradesController],
      providers: [
        { provide: GradesService, useValue: { findByStudent } },
        { provide: GradesOwnershipService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.user = { sub: 'user-1', tenant_id: 'tenant-1' };
          req.userRoles = ['teacher'];
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  afterAll(async () => app.close());
  beforeEach(() => findByStudent.mockClear());

  it('accepts every published key and hands the coerced values to the service', async () => {
    await get()
      .query({ termId: TERM, learnerOnly: 'true', page: '2', limit: '100' })
      .expect(200);

    expect(findByStudent).toHaveBeenCalledWith(
      STUDENT,
      'tenant-1',
      TERM,
      true,
      { page: 2, limit: 100 },
      { userId: 'user-1', roles: ['teacher'] },
    );
  });

  it('accepts a request with no query keys (cursor mode, default page size)', async () => {
    await get().expect(200);
    expect(findByStudent).toHaveBeenCalledWith(
      STUDENT,
      'tenant-1',
      undefined,
      false,
      { page: undefined, limit: undefined },
      { userId: 'user-1', roles: ['teacher'] },
    );
  });

  it.each([
    ['an unknown key', { pageSize: '10' }],
    ['a limit above 100', { limit: '101' }],
    ['a limit below 1', { limit: '0' }],
    ['a page below 1', { page: '0' }],
    ['a non-integer page', { page: '1.5' }],
    ['a non-uuid termId', { termId: 'term-1' }],
    ['a learnerOnly that is not true/false', { learnerOnly: 'yes' }],
  ])('refuses %s with 400 before the service runs', async (_label, query) => {
    await get().query(query).expect(400);
    expect(findByStudent).not.toHaveBeenCalled();
  });
});
