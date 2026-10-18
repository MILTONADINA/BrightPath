import { AuditService } from '../audit/audit.service';
import { logTenantUpdate } from './platform-audit.helper';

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
});
