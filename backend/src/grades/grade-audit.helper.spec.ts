import { AuditService } from '../audit/audit.service';
import { logGradeMutation } from './grade-audit.helper';

describe('logGradeMutation actor attribution', () => {
  const audit: AuditService = Object.create(AuditService.prototype);
  const log = jest.spyOn(audit, 'log').mockImplementation();
  beforeEach(() => log.mockClear());

  it('records a null userId, never an empty string, when the actor is absent', () => {
    logGradeMutation(audit, 't-1', undefined, 'UPDATE', 'g-1', {});
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't-1', userId: null }),
    );
  });

  it('records the actor when present', () => {
    logGradeMutation(audit, 't-1', 'u-1', 'UPDATE', 'g-1', {});
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u-1' }),
    );
  });
});
