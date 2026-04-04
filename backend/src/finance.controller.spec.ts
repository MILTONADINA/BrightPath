import { Test, TestingModule } from '@nestjs/testing';
import { FinanceController } from './finance.controller';
import { FeeStructuresService } from './finance/fee-structures.service';
import { InvoicesService } from './finance/invoices.service';
import { PaymentsService } from './finance/payments.service';
import { ReconciliationService } from './finance/reconciliation.service';
import { RefundsService } from './finance/refunds.service';
import { PrismaService } from './prisma/prisma.service';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';

describe('FinanceController', () => {
  let controller: FinanceController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceController],
      providers: [
        { provide: FeeStructuresService, useValue: {} },
        { provide: InvoicesService, useValue: {} },
        { provide: PaymentsService, useValue: {} },
        { provide: ReconciliationService, useValue: {} },
        { provide: RefundsService, useValue: {} },
        { provide: PrismaService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<FinanceController>(FinanceController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
