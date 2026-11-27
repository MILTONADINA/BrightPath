import { ForbiddenException } from '@nestjs/common';

const allowed = new Set<string>();
jest.mock('../common/capabilities/alumni-profile-consent.capabilities', () => ({
  ...jest.requireActual(
    '../common/capabilities/alumni-profile-consent.capabilities',
  ),
  assertAlumniProfileConsentCapability: (_roles: unknown, cap: string) => {
    if (!allowed.has(cap)) {
      const { ForbiddenException: F } = jest.requireActual('@nestjs/common');
      throw new F('denied');
    }
  },
}));
jest.mock('./alumni-consent-context.helper', () => ({
  ...jest.requireActual('./alumni-consent-context.helper'),
  resolveStaffCtx: jest.fn(),
}));
jest.mock('./alumni-purpose-grants.helper', () => ({
  readPurposeGrantStates: jest.fn(),
}));
jest.mock('./alumni-directory-state.helper', () => ({
  readDirectoryStatus: jest.fn(),
  transitionDirectory: jest.fn(),
}));
jest.mock('./alumni-profile-fields.helper', () => ({ putFreeText: jest.fn() }));
jest.mock('./alumni-award-links.helper', () => ({
  linkAward: jest.fn(),
  listAwardProjections: jest.fn(),
}));
jest.mock('./alumni-profile-history.helper', () => ({
  readProfileHistory: jest.fn(),
}));

import {
  AlumniStaffConsentService,
  staffActorFromRequest,
} from './alumni-staff-consent.service';
import { resolveStaffCtx } from './alumni-consent-context.helper';
import { readPurposeGrantStates } from './alumni-purpose-grants.helper';
import {
  readDirectoryStatus,
  transitionDirectory,
} from './alumni-directory-state.helper';
import { putFreeText } from './alumni-profile-fields.helper';
import { linkAward, listAwardProjections } from './alumni-award-links.helper';
import { readProfileHistory } from './alumni-profile-history.helper';

const ctx = { alumniId: 'al-1' };
const actor = {
  tenantId: 't1',
  userId: 'u1',
  roles: ['r'],
  scope: { kind: 'leaf' } as never,
};

describe('staffActorFromRequest', () => {
  it('maps tenant, actor, roles and scope', () => {
    expect(
      staffActorFromRequest({
        user: { tenant_id: 't1', sub: 'u1' },
        authorizedRoles: ['a'],
        organizationScope: 's',
      } as never),
    ).toEqual({ tenantId: 't1', userId: 'u1', roles: ['a'], scope: 's' });
    expect(
      staffActorFromRequest({
        user: { tenant_id: 't1', userId: 'u2' },
      } as never).userId,
    ).toBe('u2');
    expect(
      staffActorFromRequest({ user: { tenant_id: 't1' } } as never).userId,
    ).toBeNull();
  });

  it('fails closed without a tenant', () => {
    expect(() => staffActorFromRequest({ user: {} } as never)).toThrow(
      ForbiddenException,
    );
  });
});

describe('AlumniStaffConsentService', () => {
  const svc = new AlumniStaffConsentService({} as never, {} as never);
  const deps = (svc as unknown as { deps: Record<string, unknown> }).deps;

  beforeEach(() => {
    jest.clearAllMocks();
    allowed.clear();
    (resolveStaffCtx as jest.Mock).mockResolvedValue(ctx);
  });

  it('denies without the named capability before resolving the alumnus', async () => {
    await expect(svc.grantStates(actor, 'al-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      svc.transition(actor, 'al-1', 'SUSPENDED', {} as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(resolveStaffCtx).not.toHaveBeenCalled();
  });

  it('grantStates resolves under tenant + leaf scope', async () => {
    allowed.add('alumni.profile_consent.grant_status.read');
    (readPurposeGrantStates as jest.Mock).mockResolvedValue(['g']);
    (readDirectoryStatus as jest.Mock).mockResolvedValue('ELIGIBLE');
    await expect(svc.grantStates(actor, 'al-1')).resolves.toEqual({
      alumni_id: 'al-1',
      grants: ['g'],
      directory: 'ELIGIBLE',
    });
    expect(resolveStaffCtx).toHaveBeenCalledWith(
      deps,
      't1',
      'al-1',
      'u1',
      actor.scope,
    );
  });

  it('history requires history.read', async () => {
    allowed.add('alumni.profile_consent.grant_status.read');
    await expect(svc.history(actor, 'al-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    allowed.add('alumni.profile_consent.history.read');
    (readProfileHistory as jest.Mock).mockResolvedValue(['h']);
    await expect(svc.history(actor, 'al-1')).resolves.toEqual(['h']);
  });

  it('awards and linkAward', async () => {
    allowed.add('alumni.profile_consent.grant_status.read');
    (listAwardProjections as jest.Mock).mockResolvedValue(['a']);
    await expect(svc.awards(actor, 'al-1')).resolves.toEqual(['a']);
    await expect(
      svc.linkAward(actor, 'al-1', {} as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    allowed.add('alumni.profile_consent.award.link');
    await svc.linkAward(actor, 'al-1', { award_id: 'x' } as never);
    expect(linkAward).toHaveBeenCalledWith(deps, ctx, { award_id: 'x' });
  });

  it('transition delegates the target state', async () => {
    allowed.add('alumni.profile_consent.directory.administer');
    await svc.transition(actor, 'al-1', 'CORRECTED', {
      intent_id: 'i',
    } as never);
    expect(transitionDirectory).toHaveBeenCalledWith(deps, ctx, 'CORRECTED', {
      intent_id: 'i',
    });
  });

  it('corrections map text/entries to body', async () => {
    allowed.add('alumni.profile_consent.free_text.correct');
    await svc.correctBiography(actor, 'al-1', { text: 't' } as never);
    expect(putFreeText).toHaveBeenCalledWith(deps, ctx, 'BIO', {
      text: 't',
      body: 't',
    });
    await svc.correctAchievements(actor, 'al-1', { entries: ['e'] } as never);
    expect(putFreeText).toHaveBeenCalledWith(deps, ctx, 'ACHIEVEMENTS', {
      entries: ['e'],
      body: ['e'],
    });
  });
});
