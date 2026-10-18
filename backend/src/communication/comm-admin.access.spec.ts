import { prototypeFixture } from '../../test/prototype-fixture';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import {
  COMM_ADMIN_ROLES,
  COMM_SENDER_ROLES,
  commTenantOrThrow,
  auditComm,
} from './comm-admin.access';

const req = (over: Record<string, unknown> = {}) =>
  ({ user: { tenant_id: 't-1', sub: 'u-1' }, ...over }) as unknown as Request;

describe('comm-admin.access', () => {
  it('exposes admin + (broader) sender role sets', () => {
    expect(COMM_ADMIN_ROLES).toEqual(
      expect.arrayContaining(['admin', 'principal']),
    );
    expect(COMM_SENDER_ROLES).toEqual(
      expect.arrayContaining(['teacher', 'hod', 'admin']),
    );
  });

  it('commTenantOrThrow returns the JWT tenant', () => {
    expect(commTenantOrThrow(req())).toBe('t-1');
  });

  it('commTenantOrThrow throws without tenant', () => {
    expect(() => commTenantOrThrow(req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });

  it('auditComm logs with JWT identity + resource details', () => {
    const audit = { log: jest.fn() };
    auditComm(
      audit as unknown as AuditService,
      req(),
      'UPDATE',
      'CommunicationSettings',
      'save',
      'x',
    );
    expect(audit.log).toHaveBeenCalledWith({
      tenantId: 't-1',
      userId: 'u-1',
      action: 'UPDATE',
      resourceType: 'CommunicationSettings',
      resourceId: 'x',
      changes: { scope: 'save' },
    });
  });

  it('auditComm refuses a missing tenant (403) or actor (401) and never logs', () => {
    const audit = { log: jest.fn() };
    expect(() =>
      auditComm(
        prototypeFixture(AuditService, audit),
        req({ user: { sub: 'u-1' } }),
        'READ',
        'X',
        'y',
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      auditComm(
        prototypeFixture(AuditService, audit),
        req({ user: { tenant_id: 't-1' } }),
        'READ',
        'X',
        'y',
      ),
    ).toThrow(UnauthorizedException);
    expect(audit.log).not.toHaveBeenCalled();
  });
});
