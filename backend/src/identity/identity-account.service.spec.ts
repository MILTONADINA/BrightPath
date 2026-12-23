import { ForbiddenException } from '@nestjs/common';
import { IdentityAccountService } from './identity-account.service';
import { assertRequirementAdmitted } from './identity-requirement-gate';
import {
  assertIdentityCapability,
  rolesGrantIdentityCapability,
} from '../common/capabilities/identity.capabilities';
import { resolveActorRoleRows } from '../common/organization-scope.helper';
import { selectBoundContext } from './identity-context-selection.helper';
import { isAllowedStatusEdge } from './identity-account-status.rules';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';

jest.mock('./identity-requirement-gate', () => ({
  ...jest.requireActual<typeof import('./identity-requirement-gate')>(
    './identity-requirement-gate',
  ),
  assertRequirementAdmitted: jest.fn(),
  operationDisabled: () => new Error('OPERATION_DISABLED'),
}));
jest.mock('../common/capabilities/identity.capabilities', () => ({
  assertIdentityCapability: jest.fn(),
  rolesGrantIdentityCapability: jest.fn(),
}));
jest.mock('../common/organization-scope.helper', () => ({
  ...jest.requireActual<typeof import('../common/organization-scope.helper')>(
    '../common/organization-scope.helper',
  ),
  resolveActorRoleRows: jest.fn(),
}));
jest.mock('./identity-context-selection.helper', () => ({
  selectBoundContext: jest.fn(),
}));
jest.mock('./identity-account-status.rules', () => ({
  ...jest.requireActual('./identity-account-status.rules'),
  isAllowedStatusEdge: jest.fn(),
}));

const gate = assertRequirementAdmitted as jest.Mock;
const cap = assertIdentityCapability as jest.Mock;
const rowsFor = resolveActorRoleRows as jest.Mock;
const edge = isAllowedStatusEdge as jest.Mock;

const req = (over: Record<string, unknown> = {}) =>
  ({
    authorizedRoles: ['admin'],
    user: { tenant_id: 't1', sub: 'actor1', sessionId: 'sess1' },
    ...over,
  }) as never;

function build() {
  const prisma = {
    profiles: { findFirst: jest.fn() },
    // FR-015: no current role grant unless a test adds one.
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
  };
  return { prisma, svc: new IdentityAccountService(prisma as never) };
}

beforeEach(() => {
  jest.resetAllMocks();
  edge.mockReturnValue(false);
  // A tenant-wide administrator who holds the capability.
  jest.mocked(rolesGrantIdentityCapability).mockReturnValue(true);
  rowsFor.mockResolvedValue([{ role: 'admin', organization_id: null }]);
});

describe('IdentityAccountService disabled operations', () => {
  it('bind and changeContact pass the release gate for their requirement, then refuse', () => {
    const { svc } = build();
    expect(() => svc.bind(req(), {} as never)).toThrow('OPERATION_DISABLED');
    expect(gate).toHaveBeenLastCalledWith(
      'BP-PRINCIPAL-BIND-001',
      EMPTY_RELEASE_ADMISSION.admitted,
      EMPTY_RELEASE_ADMISSION.cellOverrides,
    );
    expect(() => svc.changeContact(req(), {} as never)).toThrow(
      'OPERATION_DISABLED',
    );
    expect(gate).toHaveBeenLastCalledWith(
      'BP-ACCOUNT-CONTACT-001',
      EMPTY_RELEASE_ADMISSION.admitted,
      EMPTY_RELEASE_ADMISSION.cellOverrides,
    );
  });

  it('a closed release gate wins before any other work', () => {
    const { svc } = build();
    gate.mockImplementation(() => {
      throw new Error('GATED');
    });
    expect(() => svc.bind(req(), {} as never)).toThrow('GATED');
    expect(() => svc.authorityTransition(req(), 'l1', {} as never)).toThrow(
      'GATED',
    );
    expect(cap).not.toHaveBeenCalled();
  });

  it('authorityTransition requires the capability from the authorized roles, defaulting to none', () => {
    const { svc } = build();
    expect(() => svc.authorityTransition(req(), 'l1', {} as never)).toThrow(
      'OPERATION_DISABLED',
    );
    expect(cap).toHaveBeenLastCalledWith(
      ['admin'],
      'identity.authority.transition',
    );
    expect(() =>
      svc.authorityTransition(
        req({ authorizedRoles: undefined }),
        'l1',
        {} as never,
      ),
    ).toThrow('OPERATION_DISABLED');
    expect(cap).toHaveBeenLastCalledWith([], 'identity.authority.transition');
    cap.mockImplementation(() => {
      throw new Error('NO_CAP');
    });
    expect(() => svc.authorityTransition(req(), 'l1', {} as never)).toThrow(
      'NO_CAP',
    );
  });
});

describe('IdentityAccountService.transitionStatus', () => {
  const body = { to_status: 'suspended' } as never;

  it('requires the capability and a tenant before reading any profile', async () => {
    const t = build();
    cap.mockImplementation(() => {
      throw new Error('NO_CAP');
    });
    await expect(t.svc.transitionStatus(req(), 'p1', body)).rejects.toThrow(
      'NO_CAP',
    );
    cap.mockReset();
    await expect(
      t.svc.transitionStatus(req({ user: { sub: 'a' } }), 'p1', body),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(t.prisma.profiles.findFirst).not.toHaveBeenCalled();
  });

  it('requires an authenticated actor', async () => {
    const t = build();
    await expect(
      t.svc.transitionStatus(req({ user: { tenant_id: 't1' } }), 'p1', body),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('accepts userId as the actor when sub is absent', async () => {
    const t = build();
    t.prisma.profiles.findFirst.mockResolvedValue(null);
    await expect(
      t.svc.transitionStatus(
        req({ user: { tenant_id: 't1', userId: 'u9' } }),
        'p1',
        body,
      ),
    ).rejects.toMatchObject({ message: 'Account not found.' });
  });

  it('looks the account up inside the actor tenant only and hides a foreign account as not found', async () => {
    const t = build();
    t.prisma.profiles.findFirst.mockResolvedValue(null);
    await expect(
      t.svc.transitionStatus(req(), 'p1', body),
    ).rejects.toMatchObject({ message: 'Account not found.' });
    expect(t.prisma.profiles.findFirst).toHaveBeenCalledWith({
      where: { id: 'p1', tenant_id: 't1' },
      select: { id: true, status: true },
    });
  });

  it('refuses an unknown stored status, a forbidden self-reactivation and an undecided edge with the same answer', async () => {
    const t = build();
    t.prisma.profiles.findFirst.mockResolvedValue({
      id: 'p1',
      status: 'bogus',
    });
    await expect(
      t.svc.transitionStatus(req(), 'p1', body),
    ).rejects.toMatchObject({ message: 'This status change is not allowed.' });
    t.prisma.profiles.findFirst.mockResolvedValue({
      id: 'actor1',
      status: 'restricted',
    });
    edge.mockReturnValue(true);
    await expect(
      t.svc.transitionStatus(req(), 'actor1', { to_status: 'active' } as never),
    ).rejects.toMatchObject({ message: 'This status change is not allowed.' });
    t.prisma.profiles.findFirst.mockResolvedValue({
      id: 'p1',
      status: 'active',
    });
    edge.mockReturnValue(false);
    await expect(
      t.svc.transitionStatus(req(), 'p1', body),
    ).rejects.toMatchObject({ message: 'This status change is not allowed.' });
  });

  it('even an admitted edge stays disabled until the decision lands (no write happens)', async () => {
    const t = build();
    t.prisma.profiles.findFirst.mockResolvedValue({
      id: 'p1',
      status: 'active',
    });
    edge.mockReturnValue(true);
    await expect(t.svc.transitionStatus(req(), 'p1', body)).rejects.toThrow(
      'OPERATION_DISABLED',
    );
  });
});

describe('IdentityAccountService contexts', () => {
  it('lists contexts from the actor role rows in the actor tenant', async () => {
    const t = build();
    rowsFor.mockResolvedValue([]);
    await expect(t.svc.listContexts(req())).resolves.toEqual({
      items: [],
      complete: true,
      next_cursor: null,
    });
    expect(gate).toHaveBeenCalledWith(
      'BP-ACCOUNT-MULTITENANT-001',
      EMPTY_RELEASE_ADMISSION.admitted,
      EMPTY_RELEASE_ADMISSION.cellOverrides,
    );
    expect(rowsFor).toHaveBeenCalledWith(t.prisma, 't1', 'actor1');
  });

  it('listing requires a tenant', async () => {
    const t = build();
    await expect(
      t.svc.listContexts(req({ user: { sub: 'a' } })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(rowsFor).not.toHaveBeenCalled();
  });

  it('selection re-resolves fresh rows and binds the session from the verified token only', async () => {
    const t = build();
    rowsFor.mockResolvedValue(['row']);
    (selectBoundContext as jest.Mock).mockResolvedValue({ ok: true });
    const body = { context_id: 'c1', session_id: 'forged' } as never;
    await expect(t.svc.selectContext(req(), body)).resolves.toEqual({
      ok: true,
    });
    const call = (selectBoundContext as jest.Mock).mock.calls[0];
    expect(call[0]).toEqual({ prisma: t.prisma });
    expect(call[1]).toMatchObject({
      tenantId: 't1',
      principalId: 'actor1',
      sessionId: 'sess1',
    });
    expect(call[2]).toEqual(['row']);
    expect(call[3]).toBe(body);
  });

  it('selection passes a null session when the token carries none, and requires a tenant', async () => {
    const t = build();
    rowsFor.mockResolvedValue([]);
    (selectBoundContext as jest.Mock).mockResolvedValue(null);
    await t.svc.selectContext(
      req({ user: { tenant_id: 't1', sub: 'a' } }),
      {} as never,
    );
    expect(
      (selectBoundContext as jest.Mock).mock.calls[0][1].sessionId,
    ).toBeNull();
    await expect(
      t.svc.selectContext(req({ user: {} }), {} as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
