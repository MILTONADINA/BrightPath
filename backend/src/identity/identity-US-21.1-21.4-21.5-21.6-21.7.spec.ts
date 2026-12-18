import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { IdentityAccountService } from './identity-account.service';
import {
  ACCOUNT_STATUSES,
  isAllowedStatusEdge,
  isSelfReactivationForbidden,
  parseAccountStatus,
} from './identity-account-status.rules';
import {
  contextsFromRoleRows,
  selectContext,
} from './identity-contexts.helper';

/**
 * US-21.1 / FR-023 bind, US-21.4 / FR-014 / FR-027 contact change, US-21.5 /
 * FR-016 status, US-21.6 / FR-015 / FR-009 contexts, US-21.7 / FR-013
 * authority transition: every operation is server-denied in this build and
 * the decided rules hold independently of admission.
 */
const ORG_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ORG_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function service() {
  const prisma = {
    profiles: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn().mockResolvedValue([]) },
  };
  return { svc: new IdentityAccountService(prisma as never), prisma };
}

const req = {
  user: { sub: 'u-1', tenant_id: 't-1' },
  authorizedRoles: ['admin'],
} as never;

function expectDisabled(fn: () => unknown) {
  try {
    fn();
    throw new Error('expected refusal');
  } catch (error) {
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
  }
}

describe('feature 21 account operations are server-denied (FR-005)', () => {
  it('US-21.1 / FR-023: bind is refused before any read', () => {
    const { svc, prisma } = service();
    expectDisabled(() => svc.bind(req, { intent_id: 'x', ceremony_ref: 'c' }));
    expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
  });

  it('US-21.4 / FR-014 / FR-027: contact change is server-denied in V1', () => {
    const { svc } = service();
    expectDisabled(() =>
      svc.changeContact(req, { intent_id: 'x', channel: 'email' }),
    );
  });

  it('US-21.7 / FR-013 NOT_PROVEN (DECISION::BP-ACCOUNT-AGE-TRANSITION-001 is undecided; only the fail-closed refusal is asserted): authority transition is refused (age rule OPEN)', () => {
    const { svc } = service();
    expectDisabled(() =>
      svc.authorityTransition(req, 'l-1', {
        intent_id: 'x',
        effective_at: '2026-11-10T00:00:00Z',
        jurisdiction_ref: 'j',
      }),
    );
  });

  it('US-21.5 / FR-016 NOT_PROVEN (DECISION::BP-ACCOUNT-STATUS-001 edge table and appeal path are undecided; only the fail-closed refusal is asserted): status transition is refused before any read', async () => {
    const { svc, prisma } = service();
    await expect(
      svc.transitionStatus(req, 'p-1', {
        intent_id: 'x',
        to_status: 'suspended',
        reason_code: 'staff_exit',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
  });

  it('US-21.6 / FR-015: contexts are refused before any read', async () => {
    const { svc, prisma } = service();
    await expect(svc.listContexts(req)).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });
});

describe('US-21.5 / FR-016 status rules', () => {
  it('models exactly the six states', () => {
    expect([...ACCOUNT_STATUSES]).toEqual([
      'pending',
      'active',
      'restricted',
      'compromised',
      'suspended',
      'closed',
    ]);
  });

  it('allows no edge until DECISION::BP-ACCOUNT-STATUS-001 is made', () => {
    for (const from of ACCOUNT_STATUSES) {
      for (const to of ACCOUNT_STATUSES) {
        expect(isAllowedStatusEdge(from, to)).toBe(false);
      }
    }
    expect(
      isAllowedStatusEdge('active', 'suspended', [['active', 'suspended']]),
    ).toBe(true);
    expect(
      isAllowedStatusEdge('active', 'active', [['active', 'active']]),
    ).toBe(false);
  });

  it('restricted and compromised accounts never reactivate themselves', () => {
    expect(isSelfReactivationForbidden(true, 'compromised', 'active')).toBe(
      true,
    );
    expect(isSelfReactivationForbidden(true, 'restricted', 'active')).toBe(
      true,
    );
    expect(isSelfReactivationForbidden(false, 'restricted', 'active')).toBe(
      false,
    );
  });

  it('never guesses a legacy status into a state', () => {
    expect(parseAccountStatus('active')).toBe('active');
    expect(parseAccountStatus('archived')).toBeNull();
    expect(parseAccountStatus('disabled')).toBeNull();
    expect(parseAccountStatus(null)).toBeNull();
  });
});

describe('US-21.6 / FR-015 / FR-009 context selection', () => {
  const rows = [
    { role: 'teacher', organization_id: ORG_B },
    { role: 'admin', organization_id: ORG_A },
    { role: 'teacher', organization_id: ORG_A },
  ];

  it('lists only distinct contexts from live role rows', () => {
    expect(contextsFromRoleRows('t-1', rows)).toEqual([
      { tenant_id: 't-1', organization_id: ORG_A },
      { tenant_id: 't-1', organization_id: ORG_B },
    ]);
  });

  it('a role label cannot choose a broader (tenant-wide) context', () => {
    expect(() => selectContext('t-1', rows, null)).toThrow(DomainException);
  });

  it('a membership removed between list and select is denied; others survive', () => {
    const after = rows.filter((r) => r.organization_id !== ORG_B);
    expect(() => selectContext('t-1', after, ORG_B)).toThrow(DomainException);
    expect(selectContext('t-1', after, ORG_A)).toEqual({
      tenant_id: 't-1',
      organization_id: ORG_A,
    });
  });

  it('the denial is uniform and names no school', () => {
    try {
      selectContext('t-1', [], ORG_A);
      throw new Error('expected a denial');
    } catch (error) {
      const e = error as DomainException;
      expect(e.code).toBe(ErrorCode.IDENTITY_CONTEXT_DENIED);
      expect(JSON.stringify(e.getResponse())).not.toContain(ORG_A);
    }
  });
});
