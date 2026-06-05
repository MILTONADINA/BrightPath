import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import {
  COUNSELING_ROLES,
  auditCounseling,
  auditWelfare,
} from './counseling.access';

const req = (over: Record<string, unknown> = {}) =>
  ({ user: { tenant_id: 't-1', sub: 'u-1' }, ...over }) as unknown as Request;

describe('counseling.access', () => {
  let audit: { log: jest.Mock };

  beforeEach(() => {
    audit = { log: jest.fn() };
  });

  it('exposes the welfare-capable role set', () => {
    expect(COUNSELING_ROLES).toEqual(
      expect.arrayContaining([
        'admin',
        'counselor',
        'principal',
        'senior_master',
      ]),
    );
  });

  it('auditCounseling logs against CounselingSession with JWT identity', () => {
    auditCounseling(audit as unknown as AuditService, req(), 'READ', 'list');
    expect(audit.log).toHaveBeenCalledWith({
      tenantId: 't-1',
      userId: 'u-1',
      action: 'READ',
      resourceType: 'CounselingSession',
      resourceId: undefined,
      changes: { scope: 'list' },
    });
  });

  it('auditWelfare logs against WelfareRecord with the resource id', () => {
    auditWelfare(
      audit as unknown as AuditService,
      req(),
      'UPDATE',
      'status',
      'w-1',
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'WelfareRecord',
        action: 'UPDATE',
        resourceId: 'w-1',
        changes: { scope: 'status' },
      }),
    );
  });

  it('falls back to empty identity when the JWT context is absent', () => {
    auditCounseling(
      audit as unknown as AuditService,
      req({ user: {} }),
      'CREATE',
      'create',
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: '', userId: '' }),
    );
  });
});
