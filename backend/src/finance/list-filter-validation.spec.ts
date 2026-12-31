import { FinanceCollectionCapabilityService } from '../finance-collection/finance-collection-capability.service';
import { FeeStructureListGuard } from './fee-structure-list.guard';
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { injectGet } from '../../test/support/in-memory-http-request';
import { ClassesController } from '../classes/classes.controller';
import { ClassesService } from '../classes/classes.service';
import { FinanceFeeStructuresController } from './finance-fee-structures.controller';
import { FinanceRefundsController } from './finance-refunds.controller';
import { FeeStructuresService } from './fee-structures.service';
import { RefundsService } from './refunds.service';
import { LegacyRefundDelegationService } from './legacy-refund-delegation.service';

const ACADEMIC_YEAR_ID = '11111111-1111-4111-8111-111111111111';
const TEACHER_ID = '22222222-2222-4222-8222-222222222222';
const GRADE_LEVEL_ID = '33333333-3333-4333-8333-333333333333';
const organizationScope = {
  tenantWide: false,
  organizationIds: ['school-1'],
};

const classesService = {
  findAll: jest.fn().mockResolvedValue({
    data: [],
    meta: { total: 0, page: 1, limit: 25, hasMore: false },
  }),
};
const feeStructuresService = { findAll: jest.fn().mockResolvedValue([]) };
const refundsService = { findAll: jest.fn().mockResolvedValue([]) };
const refundDelegation = {
  requestAmount: jest.fn(),
  requestFull: jest.fn(),
  decide: jest.fn(),
  confirm: jest.fn(),
};

const setUser = {
  canActivate(context: ExecutionContext) {
    context.switchToHttp().getRequest().user = {
      sub: 'user-1',
      tenant_id: 'tenant-1',
    };
    context.switchToHttp().getRequest().organizationScope = organizationScope;
    return true;
  },
};

describe('advertised list filters under the global ValidationPipe', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [
        ClassesController,
        FinanceFeeStructuresController,
        FinanceRefundsController,
      ],
      providers: [
        { provide: ClassesService, useValue: classesService },
        { provide: FeeStructuresService, useValue: feeStructuresService },
        {
          provide: FinanceCollectionCapabilityService,
          useValue: { organizationsWith: () => Promise.resolve([]) },
        },
        { provide: RefundsService, useValue: refundsService },
        { provide: LegacyRefundDelegationService, useValue: refundDelegation },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(setUser)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FeeStructureListGuard)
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

  it('GET /classes accepts both documented filters and pagination', async () => {
    const response = await injectGet(
      app,
      '/api/v1/classes?' +
        new URLSearchParams({
          academic_year_id: ACADEMIC_YEAR_ID,
          class_teacher_id: TEACHER_ID,
          page: '2',
          limit: '10',
        }),
    );
    expect(response.status).toBe(200);

    expect(classesService.findAll).toHaveBeenCalledWith('user-1', {
      academicYearId: ACADEMIC_YEAR_ID,
      teacherId: TEACHER_ID,
      page: 2,
      limit: 10,
    });
  });

  it('GET /finance/fee-structures accepts both documented filters', async () => {
    const response = await injectGet(
      app,
      '/api/v1/finance/fee-structures?' +
        new URLSearchParams({
          academic_year_id: ACADEMIC_YEAR_ID,
          grade_level_id: GRADE_LEVEL_ID,
          page: '1',
          limit: '25',
        }),
    );
    expect(response.status).toBe(200);

    expect(feeStructuresService.findAll).toHaveBeenCalledWith(
      'user-1',
      ACADEMIC_YEAR_ID,
      GRADE_LEVEL_ID,
      { after: undefined, limit: 25 },
      organizationScope,
      'tenant-1',
    );
  });

  it('GET /finance/refunds accepts its documented status filter', async () => {
    const response = await injectGet(
      app,
      '/api/v1/finance/refunds?status=pending&after=refund-cursor&limit=10',
    );
    expect(response.status).toBe(200);

    expect(refundsService.findAll).toHaveBeenCalledWith(
      'tenant-1',
      {
        status: 'pending',
        take: 10,
        after: 'refund-cursor',
      },
      organizationScope,
    );
  });

  it('GET /finance/refunds normalizes canonical CSV status tokens', async () => {
    const response = await injectGet(
      app,
      '/api/v1/finance/refunds?status=Pending%2C%20processed',
    );
    expect(response.status).toBe(200);
    expect(refundsService.findAll).toHaveBeenCalledWith(
      'tenant-1',
      { status: 'pending,processed', take: 25, after: undefined },
      organizationScope,
    );
  });

  it('GET /finance/refunds rejects unknown or empty status members', async () => {
    for (const status of ['complete', 'pending,,processed']) {
      refundsService.findAll.mockClear();
      const response = await injectGet(
        app,
        `/api/v1/finance/refunds?status=${encodeURIComponent(status)}`,
      );
      expect(response.status).toBe(400);
      expect(refundsService.findAll).not.toHaveBeenCalled();
    }
  });

  it('GET /finance/refunds rejects a partially numeric limit', async () => {
    const response = await injectGet(
      app,
      '/api/v1/finance/refunds?limit=25junk',
    );
    expect(response.status).toBe(400);
    expect(refundsService.findAll).not.toHaveBeenCalled();
  });

  it('still rejects a genuinely unknown query key', async () => {
    const response = await injectGet(
      app,
      '/api/v1/classes?unsupportedFilter=x',
    );
    expect(response.status).toBe(400);
    expect(classesService.findAll).not.toHaveBeenCalled();
  });
});
