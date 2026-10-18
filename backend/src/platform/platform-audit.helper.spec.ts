import { AuditService } from '../audit/audit.service';
import {
  logSuccessfulScheduledJobUpdate,
  logSupportTicketUpdate,
  logTenantUpdate,
} from './platform-audit.helper';

describe('logPlatformUpdate actor attribution', () => {
  const audit: AuditService = Object.create(AuditService.prototype);
  const log = jest.spyOn(audit, 'log').mockImplementation();
  beforeEach(() => log.mockClear());

  it('records a null userId, never an empty string, when the actor is absent', () => {
    logTenantUpdate(audit, 't-1', { name: 'x' });
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't-1', userId: null }),
    );
  });

  it('audits a support ticket under its own tenant', () => {
    logSupportTicketUpdate(audit, 't-9', 'st-1', { status: 'open' }, 'u-1');
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 't-9',
        resourceType: 'SupportTicket',
        resourceId: 'st-1',
      }),
    );
  });

  it('never audits a tenant-less ticket or job under an empty tenant', () => {
    logSupportTicketUpdate(audit, null, 'st-1', {}, 'u-1');
    logSuccessfulScheduledJobUpdate(audit, true, null, 'job-1', {}, 'u-1');
    expect(log).not.toHaveBeenCalled();
  });
});
