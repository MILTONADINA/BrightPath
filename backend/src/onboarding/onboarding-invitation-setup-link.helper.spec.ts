import { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isCeremonyRowAdmitted } from '../auth-ceremonies/ceremony-catalogue';
import {
  configuredPortalOrigin,
  OnboardingInvitationSetupLinkIssuer,
  SETUP_LINK_CEREMONY_ROW,
} from './onboarding-invitation-setup-link.helper';

jest.mock('../auth-ceremonies/ceremony-catalogue', () => ({
  isCeremonyRowAdmitted: jest.fn(),
}));

const admitted = isCeremonyRowAdmitted as jest.Mock;

describe('configuredPortalOrigin', () => {
  it('returns the exact origin of http(s) URLs', () => {
    expect(configuredPortalOrigin(' https://portal.example.com/app?x=1 ')).toBe(
      'https://portal.example.com',
    );
    expect(configuredPortalOrigin('http://localhost:8080/x')).toBe(
      'http://localhost:8080',
    );
  });
  it('is null for missing, blank, malformed or non-http values', () => {
    expect(configuredPortalOrigin(undefined)).toBeNull();
    expect(configuredPortalOrigin('   ')).toBeNull();
    expect(configuredPortalOrigin('not a url')).toBeNull();
    expect(configuredPortalOrigin('ftp://files.example.com')).toBeNull();
  });
});

describe('OnboardingInvitationSetupLinkIssuer', () => {
  const findMany = jest.fn();
  const prisma = { public_users: { findMany } };
  const config = { get: jest.fn() };
  const recovery = { issueSetup: jest.fn() };
  const store = { event: jest.fn() };
  const invitation = {
    tenantId: 't1',
    email: ' Kim@School.Org ',
    actorUserId: 'admin1',
  };
  const make = (r: unknown = recovery, s: unknown = store) =>
    new OnboardingInvitationSetupLinkIssuer(
      prisma as never,
      config as never,
      r as never,
      s as never,
    );
  let warn: jest.SpyInstance;

  beforeEach(() => {
    jest.resetAllMocks();
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    admitted.mockReturnValue(true);
    config.get.mockReturnValue('https://portal.example.com/x');
    findMany.mockResolvedValue([{ id: 'sub1' }]);
    recovery.issueSetup.mockResolvedValue(undefined);
    store.event.mockResolvedValue(undefined);
  });
  afterEach(() => warn.mockRestore());

  it('issues a single-use origin-bound link for a tenant-scoped live subject', async () => {
    await expect(
      make().issueForInvitation(invitation, { A: 'b' }),
    ).resolves.toBe('issued');
    expect(admitted).toHaveBeenCalledWith(SETUP_LINK_CEREMONY_ROW, { A: 'b' });
    expect(config.get).toHaveBeenCalledWith('FRONTEND_URL');
    expect(findMany).toHaveBeenCalledWith({
      where: {
        email: { equals: 'kim@school.org', mode: 'insensitive' },
        deleted_at: null,
        status: 'active',
        OR: [{ tenant_id: 't1' }, { tenant_id: null }],
      },
      select: { id: true },
      take: 2,
    });
    expect(recovery.issueSetup).toHaveBeenCalledWith('sub1', 'kim@school.org', {
      origin: 'https://portal.example.com',
      source: 'inviter:admin1',
    });
    expect(store.event).not.toHaveBeenCalled();
  });

  it('uses "unknown" as the budget source when there is no inviting actor', async () => {
    await make().issueForInvitation({ ...invitation, actorUserId: null });
    expect(recovery.issueSetup.mock.calls[0][2].source).toBe('inviter:unknown');
  });

  it('withholds when the ceremony row is not admitted or recovery is absent', async () => {
    admitted.mockReturnValue(false);
    await expect(make().issueForInvitation(invitation)).resolves.toBe(
      'withheld_disabled',
    );
    expect(store.event).toHaveBeenCalledWith({
      ceremonyId: null,
      subjectUserId: null,
      kind: 'setup.withheld_disabled',
    });
    admitted.mockReturnValue(true);
    await expect(make(null).issueForInvitation(invitation)).resolves.toBe(
      'withheld_disabled',
    );
    expect(findMany).not.toHaveBeenCalled();
  });

  it('withholds when the portal origin is not configured', async () => {
    config.get.mockReturnValue(undefined);
    await expect(make().issueForInvitation(invitation)).resolves.toBe(
      'withheld_config',
    );
    expect(findMany).not.toHaveBeenCalled();
  });

  it('withholds when the subject lookup fails or finds nobody', async () => {
    findMany.mockRejectedValue(new Error('db down'));
    await expect(make().issueForInvitation(invitation)).resolves.toBe(
      'withheld_unavailable',
    );
    findMany.mockResolvedValue([]);
    await expect(make().issueForInvitation(invitation)).resolves.toBe(
      'withheld_no_subject',
    );
    expect(recovery.issueSetup).not.toHaveBeenCalled();
  });

  it('classifies budget exhaustion separately from other issue failures', async () => {
    recovery.issueSetup.mockRejectedValueOnce(
      new DomainException(ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED, 'budget'),
    );
    await expect(make().issueForInvitation(invitation)).resolves.toBe(
      'withheld_budget',
    );
    expect(store.event).toHaveBeenCalledWith({
      ceremonyId: null,
      subjectUserId: 'sub1',
      kind: 'setup.withheld_budget',
    });
    recovery.issueSetup.mockRejectedValueOnce(new Error('smtp'));
    await expect(make().issueForInvitation(invitation)).resolves.toBe(
      'withheld_unavailable',
    );
    recovery.issueSetup.mockRejectedValueOnce(
      new DomainException(ErrorCode.PROVIDER_THROTTLED, 'other'),
    );
    await expect(make().issueForInvitation(invitation)).resolves.toBe(
      'withheld_unavailable',
    );
  });

  it('never rethrows when recording the withheld event fails, and works without a store', async () => {
    store.event.mockRejectedValue(new Error('store down'));
    config.get.mockReturnValue(undefined);
    await expect(make().issueForInvitation(invitation)).resolves.toBe(
      'withheld_config',
    );
    expect(warn).toHaveBeenCalledWith(
      'invitation setup link event not recorded',
    );
    await expect(
      make(recovery, null).issueForInvitation(invitation),
    ).resolves.toBe('withheld_config');
  });
});
