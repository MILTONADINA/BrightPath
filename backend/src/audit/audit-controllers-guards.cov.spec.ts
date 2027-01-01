import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import { operatorRefusal } from '../auth/role-grants/authority-source.operator.helper';
import { SECURITY_AUDIT_CAPABILITIES as CAP } from '../common/capabilities/security-audit.capabilities';
import {
  API_PROVIDER_OBSERVABILITY_CAPABILITY_KEY,
  ApiProviderObservabilityCapabilityGuard,
  RequireApiProviderObservabilityCapability,
} from './api-provider-observability-capability.guard';
import { AuditAccessGrantsController } from './audit-access-grants.controller';
import { AuditVerifyController } from './audit-verify.controller';
import { writeAuditDisclosureReceipt } from './audit-disclosure.helper';
import { resolveSecurityAuditActor } from './security-audit-actor.helper';

jest.mock('../auth/role-grants/authority-source.operator.helper', () => ({
  operatorRefusal: jest.fn(),
}));
jest.mock('./audit-disclosure.helper', () => ({
  ...jest.requireActual('./audit-disclosure.helper'),
  writeAuditDisclosureReceipt: jest.fn(),
}));
jest.mock('./security-audit-actor.helper', () => ({
  resolveSecurityAuditActor: jest.fn(),
}));

const T = 'tenant-1';
const U = 'user-1';

describe('ApiProviderObservabilityCapabilityGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const prisma = {};
  const signals = { record: jest.fn() };
  const roster = { entries: jest.fn() };
  const marks = { read: jest.fn() };
  const guard = new ApiProviderObservabilityCapabilityGuard(
    reflector as unknown as Reflector,
    prisma as never,
    signals as never,
    roster as never,
    marks as never,
  );
  const ctx = (user?: object) =>
    ({
      getHandler: () => 'h',
      getClass: () => 'c',
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as any;
  const full = { sub: U, tenant_id: T };
  const refused = operatorRefusal as jest.Mock;
  beforeEach(() => {
    jest.clearAllMocks();
    reflector.getAllAndOverride.mockReturnValue(['ops.signals.read']);
    refused.mockResolvedValue(null);
  });

  const denied = async (context: ReturnType<typeof ctx>) => {
    await expect(guard.canActivate(context)).rejects.toMatchObject({
      code: ErrorCode.OPERATION_NOT_PERMITTED,
    });
    expect(signals.record).toHaveBeenLastCalledWith('auth_denial_total', {
      surface: 'control_plane',
    });
  };

  it('decorator stores the capability under the guard key', () => {
    class C {
      @RequireApiProviderObservabilityCapability('ops.signals.read') h() {}
    }
    expect(
      Reflect.getMetadata(
        API_PROVIDER_OBSERVABILITY_CAPABILITY_KEY,
        C.prototype.h,
      ),
    ).toEqual(['ops.signals.read']);
  });

  it('admits an operator for exactly the declared capability', async () => {
    await expect(guard.canActivate(ctx(full))).resolves.toBe(true);
    expect(refused).toHaveBeenCalledWith(
      { roster, marks },
      expect.objectContaining({
        personId: U,
        capability: 'ops.signals.read',
        tx: prisma,
        records: false,
      }),
    );
    expect(signals.record).not.toHaveBeenCalled();
  });

  it('denies and counts a person the operator door refuses', async () => {
    refused.mockResolvedValue('refused');
    await denied(ctx(full));
  });

  it('denies an undeclared route, a missing actor and impersonation without asking the door', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    await denied(ctx(full));
    reflector.getAllAndOverride.mockReturnValue(['ops.signals.read']);
    await denied(ctx({ tenant_id: T }));
    await denied(ctx(undefined));
    await denied(ctx({ ...full, impersonationSessionId: 's' }));
    expect(refused).not.toHaveBeenCalled();
  });
});

describe('AuditAccessGrantsController', () => {
  const grants = {
    request: jest.fn().mockResolvedValue({ g: 'req' }),
    approve: jest.fn().mockResolvedValue({ g: 'app' }),
    revoke: jest.fn().mockResolvedValue({ g: 'rev' }),
  };
  const caps = { holds: jest.fn() };
  const ctrl = new AuditAccessGrantsController(grants as never, caps as never);
  const req = (extra: object = {}): any => ({
    user: { sub: U, tenant_id: T },
    userRoles: ['platform_admin'],
    headers: { 'x-correlation-id': 'corr-1' },
    ...extra,
  });
  const actor = { userId: U, correlationId: 'corr-1' };
  beforeEach(() => {
    jest.clearAllMocks();
    caps.holds.mockReturnValue(true);
  });

  it('request: requires the request capability and passes the actor', async () => {
    const dto: any = { tenant_id: T };
    await expect(ctrl.request(dto, req())).resolves.toEqual({ g: 'req' });
    expect(caps.holds).toHaveBeenCalledWith(
      ['platform_admin'],
      CAP.EXCEPTIONAL_DISCLOSURE_REQUEST,
    );
    expect(grants.request).toHaveBeenCalledWith(actor, dto);
  });

  it('approve and revoke need the approve capability; revoke scopes by dto tenant', async () => {
    const dto: any = { tenant_id: T };
    await ctrl.approve('g-1', dto, req());
    expect(caps.holds).toHaveBeenLastCalledWith(
      ['platform_admin'],
      CAP.EXCEPTIONAL_DISCLOSURE_APPROVE,
    );
    expect(grants.approve).toHaveBeenCalledWith(actor, 'g-1', dto);
    await ctrl.revoke('g-1', dto, req());
    expect(caps.holds).toHaveBeenLastCalledWith(
      ['platform_admin'],
      CAP.EXCEPTIONAL_DISCLOSURE_APPROVE,
    );
    expect(grants.revoke).toHaveBeenCalledWith(actor, 'g-1', T);
  });

  it('refuses without capability, without a user id and while impersonating', () => {
    const dto: any = { tenant_id: T };
    caps.holds.mockReturnValue(false);
    expect(() => ctrl.request(dto, req())).toThrow(
      'This audit operation is not available.',
    );
    caps.holds.mockReturnValue(true);
    expect(() => ctrl.request(dto, req({ user: { tenant_id: T } }))).toThrow();
    expect(() =>
      ctrl.approve(
        'g',
        dto,
        req({ user: { sub: U, tenant_id: T, impersonationSessionId: 's' } }),
      ),
    ).toThrow();
    expect(grants.request).not.toHaveBeenCalled();
    expect(grants.approve).not.toHaveBeenCalled();
  });

  it('omits the correlation id when no header is sent', async () => {
    await ctrl.request({} as any, req({ headers: undefined }));
    expect(grants.request).toHaveBeenCalledWith(
      { userId: U, correlationId: null },
      {},
    );
  });
});

describe('AuditVerifyController', () => {
  const verifier = {
    verifyManifest: jest.fn().mockResolvedValue({ status: 'VERIFIED' }),
    verifyLiveRange: jest.fn().mockResolvedValue({ status: 'BROKEN' }),
  };
  const prisma = {};
  const caps = {};
  const ctrl = new AuditVerifyController(
    verifier as never,
    prisma as never,
    caps as never,
  );
  const rq: any = { user: { sub: U } };
  beforeEach(() => {
    jest.clearAllMocks();
    (resolveSecurityAuditActor as jest.Mock).mockResolvedValue({
      tenantId: T,
      userId: U,
      support: false,
      grantId: null,
      correlationId: 'c',
    });
  });

  it('records a VERIFY receipt before verifying a manifest in the resolved tenant', async () => {
    const manifest = { m: 1 };
    await expect(
      ctrl.verify({ tenant_id: 'other', manifest } as any, rq),
    ).resolves.toEqual({ status: 'VERIFIED' });
    expect(resolveSecurityAuditActor).toHaveBeenCalledWith(
      prisma,
      caps,
      rq,
      expect.objectContaining({
        operation: 'VERIFY',
        capability: CAP.VERIFY,
        requestedTenantId: 'other',
        route: 'POST /audit-logs/verify',
      }),
    );
    expect(writeAuditDisclosureReceipt).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        tenantId: T,
        actorId: U,
        kind: 'VERIFY',
        support: false,
        correlationId: 'c',
      }),
    );
    expect(verifier.verifyManifest).toHaveBeenCalledWith(T, manifest);
  });

  it('verifies a live range with defaults and with explicit bounds', async () => {
    await ctrl.verify({} as any, rq);
    expect(verifier.verifyLiveRange).toHaveBeenLastCalledWith(
      T,
      1,
      Number.MAX_SAFE_INTEGER,
    );
    await expect(
      ctrl.verify({ from_sequence: 5, through_sequence: 9 } as any, rq),
    ).resolves.toEqual({ status: 'BROKEN' });
    expect(verifier.verifyLiveRange).toHaveBeenLastCalledWith(T, 5, 9);
  });

  it('does not write a receipt or verify when the actor is refused', async () => {
    (resolveSecurityAuditActor as jest.Mock).mockRejectedValue(
      new Error('denied'),
    );
    await expect(ctrl.verify({} as any, rq)).rejects.toThrow('denied');
    expect(writeAuditDisclosureReceipt).not.toHaveBeenCalled();
    expect(verifier.verifyLiveRange).not.toHaveBeenCalled();
  });
});
