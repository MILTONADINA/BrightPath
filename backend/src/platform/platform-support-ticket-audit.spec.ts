import { Test } from '@nestjs/testing';
import { PlatformService } from './platform.service';
import { PlatformStatsService } from './platform-stats.service';
import { PlatformTenantsService } from './platform-tenants.service';
import { PlatformBillingService } from './platform-billing.service';
import { PlatformSystemService } from './platform-system.service';
import { AuditService } from '../audit/audit.service';

describe('PlatformService support-ticket audit outcome', () => {
  const billing = {
    updateSupportTicket: jest.fn(),
    getSupportTicketTenantId: jest.fn(),
  };
  const audit = { log: jest.fn() };
  let service: PlatformService;

  beforeEach(async () => {
    jest.resetAllMocks();
    billing.getSupportTicketTenantId.mockResolvedValue('ticket-tenant');
    const module = await Test.createTestingModule({
      providers: [
        PlatformService,
        { provide: PlatformStatsService, useValue: {} },
        { provide: PlatformTenantsService, useValue: {} },
        { provide: PlatformBillingService, useValue: billing },
        { provide: PlatformSystemService, useValue: {} },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    service = module.get(PlatformService);
  });

  it('does not resolve attribution or record success after a rejected write', async () => {
    billing.updateSupportTicket.mockResolvedValue({
      success: false,
      error: 'write rejected',
    });
    await expect(
      service.updateSupportTicket('ticket-1', { status: 'closed' }, 'actor-1'),
    ).resolves.toEqual({ success: false, error: 'write rejected' });
    expect(billing.getSupportTicketTenantId).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('attributes an applied update to the ticket tenant', async () => {
    billing.updateSupportTicket.mockResolvedValue({ success: true });
    await expect(
      service.updateSupportTicket('ticket-1', { status: 'closed' }, 'actor-1'),
    ).resolves.toEqual({ success: true });
    expect(billing.getSupportTicketTenantId).toHaveBeenCalledWith('ticket-1');
    expect(audit.log).toHaveBeenCalledWith({
      tenantId: 'ticket-tenant',
      userId: 'actor-1',
      action: 'UPDATE',
      resourceType: 'SupportTicket',
      resourceId: 'ticket-1',
      changes: { status: 'closed' },
    });
  });
});
