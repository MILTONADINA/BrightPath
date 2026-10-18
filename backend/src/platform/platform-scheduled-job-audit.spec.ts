import { PlatformService } from './platform.service';
import { PlatformStatsService } from './platform-stats.service';
import { PlatformTenantsService } from './platform-tenants.service';
import { PlatformBillingService } from './platform-billing.service';
import { PlatformSystemService } from './platform-system.service';
import { AuditService } from '../audit/audit.service';

/**
 * R113-05 regression.
 *
 * updateScheduledJob does not throw — PlatformAuditJobsService returns a
 * soft-fail envelope ({ success: false }) so the platform-admin UI can degrade
 * when the optional scheduled_jobs relation is not provisioned. PlatformService
 * logged the audit entry UNCONDITIONALLY, so throughout the entire period the
 * write was silently failing on a phantom `is_active` column, the audit trail
 * recorded every discarded toggle as an applied UPDATE. An audit trail that
 * asserts changes the database rejected is worse than no trail at all.
 *
 * Constructed directly rather than through a TestingModule: the collaborators
 * under test are the system facade and the audit sink, and nothing else on
 * PlatformService is exercised here.
 */
describe('PlatformService.updateScheduledJob — audit gating', () => {
  const build = (result: unknown, jobTenant: string | null = 'tenant-1') => {
    const system = {
      updateScheduledJob: jest.fn().mockResolvedValue(result),
      getScheduledJobTenantId: jest.fn().mockResolvedValue(jobTenant),
    };
    const audit = { log: jest.fn() };
    const service = new PlatformService(
      {} as unknown as PlatformStatsService,
      {} as unknown as PlatformTenantsService,
      {} as unknown as PlatformBillingService,
      system as unknown as PlatformSystemService,
      audit as unknown as AuditService,
    );
    return { service, system, audit };
  };

  it('logs an audit entry when the update actually landed', async () => {
    const { service, audit } = build({ success: true });

    const result = await service.updateScheduledJob(
      'job-1',
      { is_active: false },
      'admin-1',
    );

    expect(result).toEqual({ success: true });
    expect(audit.log).toHaveBeenCalledWith({
      tenantId: 'tenant-1',
      userId: 'admin-1',
      action: 'UPDATE',
      resourceType: 'ScheduledJob',
      resourceId: 'job-1',
      changes: { is_active: false },
    });
  });

  it('does NOT log when the write soft-failed', async () => {
    const { service, audit } = build({
      success: false,
      message: 'Scheduled jobs table not available',
    });

    const result = await service.updateScheduledJob(
      'job-1',
      { is_active: false },
      'admin-1',
    );

    expect(result).toEqual({
      success: false,
      message: 'Scheduled jobs table not available',
    });
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('does NOT log when the facade returns nothing at all', async () => {
    const { service, audit } = build(undefined);

    await service.updateScheduledJob('job-1', { is_active: true }, 'admin-1');

    expect(audit.log).not.toHaveBeenCalled();
  });

  it('records a null userId when the caller is anonymous', async () => {
    const { service, audit } = build({ success: true });

    await service.updateScheduledJob('job-1', { schedule: '0 2 * * *' });

    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ userId: null }),
    );
  });

  it('does NOT audit with an empty tenant when the job has none', async () => {
    const { service, audit } = build({ success: true }, null);

    await service.updateScheduledJob('job-1', { is_active: true }, 'admin-1');

    expect(audit.log).not.toHaveBeenCalled();
  });
});
