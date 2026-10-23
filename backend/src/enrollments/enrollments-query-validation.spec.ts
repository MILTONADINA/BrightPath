import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { injectGet } from '../../test/support/in-memory-http-request';
import { EnrollmentsController } from './enrollments.controller';
import { EnrollmentsService } from './enrollments.service';

const CLASS_SECTION_ID = '11111111-1111-4111-8111-111111111111';
const ACADEMIC_YEAR_ID = '22222222-2222-4222-8222-222222222222';

const enrollmentsService = {
  findAll: jest.fn().mockResolvedValue({ data: [], meta: { total: 0 } }),
};

const setUser = {
  canActivate(context: ExecutionContext) {
    context.switchToHttp().getRequest().user = {
      sub: 'user-1',
      tenant_id: 'tenant-1',
    };
    return true;
  },
};

describe('GET /enrollments query validation', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [EnrollmentsController],
      providers: [
        { provide: EnrollmentsService, useValue: enrollmentsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(setUser)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(StudentSchoolScopeGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(() => jest.clearAllMocks());
  afterAll(async () => app?.close());

  it('accepts its advertised filters together with pagination', async () => {
    const response = await injectGet(
      app,
      '/api/v1/enrollments?' +
        new URLSearchParams({
          classSectionId: CLASS_SECTION_ID,
          academicYearId: ACADEMIC_YEAR_ID,
          status: 'enrolled',
          page: '2',
          limit: '100',
        }),
    );
    expect(response.status).toBe(200);

    expect(enrollmentsService.findAll).toHaveBeenCalledWith(
      'tenant-1',
      { tenantWide: false, organizationIds: [] },
      {
        classSectionId: CLASS_SECTION_ID,
        academicYearId: ACADEMIC_YEAR_ID,
        status: 'enrolled',
        page: 2,
        limit: 100,
      },
    );
  });

  it('still rejects a genuinely unknown query key', async () => {
    const response = await injectGet(
      app,
      '/api/v1/enrollments?unsupportedFilter=x',
    );
    expect(response.status).toBe(400);
    expect(enrollmentsService.findAll).not.toHaveBeenCalled();
  });
});
