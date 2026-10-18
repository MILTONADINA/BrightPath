import { requestFixture } from '../../test/request-fixture';
import { FinancePaginationQueryDto } from './dto/finance-student-pagination-query.dto';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FinanceStudentsController } from './finance-students.controller';
import { FinanceStudentsService } from './finance-students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';

const organizationScope = {
  tenantWide: false,
  organizationIds: ['school-1'],
};
const req = (sub: string | undefined = 'u-1') =>
  ({
    user: sub === undefined ? {} : { sub },
    organizationScope,
  }) as unknown as RoleScopedRequest;

describe('FinanceStudentsController', () => {
  let controller: FinanceStudentsController;
  let students: jest.Mocked<FinanceStudentsService>;

  beforeEach(async () => {
    students = {
      listBasic: jest.fn().mockResolvedValue([]),
      listForStatements: jest.fn().mockResolvedValue([]),
      search: jest.fn().mockResolvedValue([]),
      getStatement: jest.fn().mockResolvedValue({}),
      getInvoiceTenant: jest.fn().mockResolvedValue({ tenant_id: null }),
      getInvoiceStudentProfile: jest.fn().mockResolvedValue(null),
    } as unknown as jest.Mocked<FinanceStudentsService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceStudentsController],
      providers: [{ provide: FinanceStudentsService, useValue: students }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceStudentsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('listBasic / listForStatements pass the caller sub', async () => {
    await controller.listBasic(req('u-1'), {
      limit: 100,
      after: 'basic-cursor',
    } as any);
    expect(students.listBasic).toHaveBeenCalledWith('u-1', organizationScope, {
      limit: 100,
      after: 'basic-cursor',
    });
    await controller.listForStatements(req('u-1'), {
      limit: 40,
      after: 'student-cursor',
      school_id: 'school-1',
    } as any);
    expect(students.listForStatements).toHaveBeenCalledWith(
      'u-1',
      40,
      'student-cursor',
      'school-1',
    );
  });

  it('search parses limit (defaults to 10 on NaN/absent)', async () => {
    await controller.search(req('u-1'), 'ada', '5');
    expect(students.search).toHaveBeenCalledWith(
      'u-1',
      'ada',
      5,
      organizationScope,
    );
    await controller.search(req('u-1'), 'ada', 'x');
    expect(students.search).toHaveBeenCalledWith(
      'u-1',
      'ada',
      10,
      organizationScope,
    );
    await controller.search(req('u-1'));
    expect(students.search).toHaveBeenCalledWith(
      'u-1',
      '',
      10,
      organizationScope,
    );
  });

  it('statement / invoiceTenant / invoiceStudentProfile delegate', async () => {
    await controller.statement(req('u-1'), 's-1');
    expect(students.getStatement).toHaveBeenCalledWith(
      'u-1',
      's-1',
      organizationScope,
    );
    await controller.invoiceTenant(req('u-1'), 'inv-1');
    expect(students.getInvoiceTenant).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
      organizationScope,
    );
    await controller.invoiceStudentProfile(req('u-1'), 'inv-1');
    expect(students.getInvoiceStudentProfile).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
      organizationScope,
    );
  });

  it('falls back to an empty sub when the JWT has none', async () => {
    await expect(async () =>
      controller.listBasic(
        requestFixture({ user: {} }),
        new FinancePaginationQueryDto(),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(students.listBasic).not.toHaveBeenCalled();
  });
});
