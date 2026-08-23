import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceStudentsController } from './finance-students.controller';
import { FinanceStudentsService } from './finance-students.service';
import { InvoicesService } from './invoices.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = (sub: string | undefined = 'u-1') =>
  ({ user: sub === undefined ? {} : { sub } }) as unknown as Request;

describe('FinanceStudentsController', () => {
  let controller: FinanceStudentsController;
  let students: jest.Mocked<FinanceStudentsService>;
  let invoices: jest.Mocked<InvoicesService>;

  beforeEach(async () => {
    students = {
      listBasic: jest.fn().mockResolvedValue([]),
      listForStatements: jest.fn().mockResolvedValue([]),
      search: jest.fn().mockResolvedValue([]),
      getStatement: jest.fn().mockResolvedValue({}),
      getInvoiceTenant: jest.fn().mockResolvedValue({ tenant_id: null }),
      getInvoiceStudentProfile: jest.fn().mockResolvedValue(null),
    } as unknown as jest.Mocked<FinanceStudentsService>;
    invoices = {
      getReportByTerm: jest.fn().mockResolvedValue({ totalExpected: 0 }),
    } as unknown as jest.Mocked<InvoicesService>;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceStudentsController],
      providers: [
        { provide: FinanceStudentsService, useValue: students },
        { provide: InvoicesService, useValue: invoices },
      ],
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
    await controller.listBasic(req('u-1'));
    expect(students.listBasic).toHaveBeenCalledWith('u-1');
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
    expect(students.search).toHaveBeenCalledWith('u-1', 'ada', 5);
    await controller.search(req('u-1'), 'ada', 'x');
    expect(students.search).toHaveBeenCalledWith('u-1', 'ada', 10);
    await controller.search(req('u-1'));
    expect(students.search).toHaveBeenCalledWith('u-1', '', 10);
  });

  it('statement / invoiceTenant / invoiceStudentProfile delegate', async () => {
    await controller.statement(req('u-1'), 's-1', {
      limit: 30,
    } as any);
    expect(students.getStatement).toHaveBeenCalledWith('u-1', 's-1', 30);
    await controller.invoiceTenant(req('u-1'), 'inv-1');
    expect(students.getInvoiceTenant).toHaveBeenCalledWith('u-1', 'inv-1');
    await controller.invoiceStudentProfile(req('u-1'), 'inv-1');
    expect(students.getInvoiceStudentProfile).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
    );
  });

  it('reportByTerm delegates the pipe-validated termId', async () => {
    // termId is @Query('termId', ParseUUIDPipe): an absent/empty/malformed value
    // 400s at the pipe (HTTP layer) and never reaches the handler, so the only
    // path the handler sees is a valid UUID which it forwards verbatim.
    await controller.reportByTerm(req('u-1'), 'term-1');
    expect(invoices.getReportByTerm).toHaveBeenCalledWith('u-1', 'term-1');
  });

  it('falls back to an empty sub when the JWT has none', async () => {
    await controller.listBasic({ user: {} } as unknown as Request);
    expect(students.listBasic).toHaveBeenCalledWith('');
  });
});
