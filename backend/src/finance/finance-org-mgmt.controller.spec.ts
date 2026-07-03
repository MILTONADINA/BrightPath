import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceOrgMgmtController } from './finance-org-mgmt.controller';
import { FinanceOrgMgmtService } from './finance-org-mgmt.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = { user: { sub: 'u-1' } } as unknown as Request;

describe('FinanceOrgMgmtController', () => {
  let controller: FinanceOrgMgmtController;
  let svc: jest.Mocked<FinanceOrgMgmtService>;

  beforeEach(async () => {
    svc = {
      getBillingContact: jest.fn().mockResolvedValue(null),
      setBillingContact: jest.fn().mockResolvedValue({ success: true }),
      availableTenants: jest.fn().mockResolvedValue([]),
      listInstitutions: jest.fn().mockResolvedValue([]),
      addInstitution: jest.fn().mockResolvedValue({ id: 'oi-1' }),
      removeInstitution: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as jest.Mocked<FinanceOrgMgmtService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceOrgMgmtController],
      providers: [{ provide: FinanceOrgMgmtService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceOrgMgmtController);
  });

  afterEach(() => jest.clearAllMocks());

  it('billing-contact get/set delegate with the sub', async () => {
    await controller.getBillingContact(req, 'o-1');
    expect(svc.getBillingContact).toHaveBeenCalledWith('u-1', 'o-1');
    const dto = { name: 'Jane', email: 'b@x.com' };
    await controller.setBillingContact(req, 'o-1', dto);
    expect(svc.setBillingContact).toHaveBeenCalledWith('u-1', 'o-1', dto);
  });

  it('list-institutions delegates by orgId', async () => {
    await controller.listInstitutions('o-1');
    expect(svc.listInstitutions).toHaveBeenCalledWith('o-1');
  });

  it('available-tenants + remove-institution delegate by ids', async () => {
    await controller.availableTenants('o-1');
    expect(svc.availableTenants).toHaveBeenCalledWith('o-1');
    await controller.removeInstitution('o-1', 't-1');
    expect(svc.removeInstitution).toHaveBeenCalledWith('o-1', 't-1');
    await controller.addInstitution('o-1', { tenantId: 't-2' });
    expect(svc.addInstitution).toHaveBeenCalledWith('o-1', { tenantId: 't-2' });
  });

  it('falls back to empty sub when JWT has none', async () => {
    await controller.getBillingContact(
      { user: {} } as unknown as Request,
      'o-1',
    );
    expect(svc.getBillingContact).toHaveBeenCalledWith('', 'o-1');
  });
});
