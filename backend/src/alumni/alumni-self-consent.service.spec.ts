import { NotFoundException } from '@nestjs/common';

const surface = { enabled: false };
jest.mock('../common/capabilities/alumni-profile-consent.capabilities', () => {
  const actual = jest.requireActual(
    '../common/capabilities/alumni-profile-consent.capabilities',
  );
  return {
    ...actual,
    assertAlumniSubjectSurfaceEnabled: () =>
      actual.assertAlumniSubjectSurfaceEnabled(surface.enabled),
  };
});
jest.mock('./alumni-consent-context.helper', () => ({
  ...jest.requireActual('./alumni-consent-context.helper'),
  resolveSubjectCtx: jest.fn(),
}));
jest.mock('./alumni-purpose-grants.helper', () => ({
  putPurposeGrant: jest.fn(),
  readPurposeGrantStates: jest.fn(),
  revokePurposeGrant: jest.fn(),
}));
jest.mock('./alumni-field-visibility.helper', () => ({
  putFieldVisibility: jest.fn(),
  revokeFieldVisibility: jest.fn(),
}));
jest.mock('./alumni-directory-state.helper', () => ({
  readDirectoryStatus: jest.fn(),
  transitionDirectory: jest.fn(),
}));
jest.mock('./alumni-contact-points.helper', () => ({
  listOwnContactPoints: jest.fn(),
  putContactPoint: jest.fn(),
}));
jest.mock('./alumni-profile-fields.helper', () => ({
  putExternalLink: jest.fn(),
  putFreeText: jest.fn(),
}));
jest.mock('./alumni-award-links.helper', () => ({
  listAwardProjections: jest.fn(),
}));

import { AlumniSelfConsentService } from './alumni-self-consent.service';
import {
  resolveSubjectCtx,
  UNCONFIGURED_ALUMNI_CONSENT_PORTS,
} from './alumni-consent-context.helper';
import * as grants from './alumni-purpose-grants.helper';
import * as vis from './alumni-field-visibility.helper';
import * as dir from './alumni-directory-state.helper';
import * as contacts from './alumni-contact-points.helper';
import * as fields from './alumni-profile-fields.helper';
import * as awards from './alumni-award-links.helper';

const ctx = { alumniId: 'al-1', tenantId: 't1', organizationId: 'org-1' };
const win = {
  window_start: '2026-01-01T00:00:00Z',
  window_end: '2026-12-31T00:00:00Z',
};
const winDates = {
  window_start: new Date(win.window_start),
  window_end: new Date(win.window_end),
};

describe('AlumniSelfConsentService', () => {
  const svc = new AlumniSelfConsentService(
    {} as never,
    {} as never,
    {} as never,
  );
  const deps = (svc as unknown as { deps: Record<string, unknown> }).deps;

  beforeEach(() => {
    jest.clearAllMocks();
    surface.enabled = true;
    (resolveSubjectCtx as jest.Mock).mockResolvedValue(ctx);
  });

  it('falls back to unconfigured ports when none are injected', () => {
    expect(deps.ports).toBe(UNCONFIGURED_ALUMNI_CONSENT_PORTS);
  });

  it('answers not-found before any domain read while the subject surface is closed', async () => {
    surface.enabled = false;
    await expect(svc.ownProfile('t1', 'u1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      svc.putBiography('t1', 'u1', { text: 'x' } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(resolveSubjectCtx).not.toHaveBeenCalled();
  });

  it('propagates a subject resolution denial', async () => {
    (resolveSubjectCtx as jest.Mock).mockRejectedValue(new NotFoundException());
    await expect(svc.withdraw('t1', null, {} as never)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(dir.transitionDirectory).not.toHaveBeenCalled();
  });

  it('ownProfile aggregates grants, directory, contacts and awards', async () => {
    (grants.readPurposeGrantStates as jest.Mock).mockResolvedValue(['g']);
    (dir.readDirectoryStatus as jest.Mock).mockResolvedValue('PUBLISHED');
    (contacts.listOwnContactPoints as jest.Mock).mockResolvedValue(['c']);
    (awards.listAwardProjections as jest.Mock).mockResolvedValue(['a']);
    await expect(svc.ownProfile('t1', 'u1')).resolves.toEqual({
      alumni_id: 'al-1',
      grants: ['g'],
      directory: 'PUBLISHED',
      contacts: ['c'],
      awards: ['a'],
    });
    expect(resolveSubjectCtx).toHaveBeenCalledWith(deps, 't1', 'u1');
  });

  it('putGrant converts the window to instants', async () => {
    (grants.putPurposeGrant as jest.Mock).mockResolvedValue('ok');
    await expect(
      svc.putGrant(
        't1',
        'u1',
        'MENTORSHIP' as never,
        { ...win, x: 1 } as never,
      ),
    ).resolves.toBe('ok');
    expect(grants.putPurposeGrant).toHaveBeenCalledWith(
      deps,
      ctx,
      'MENTORSHIP',
      { x: 1, ...winDates },
    );
  });

  it('revokeGrant delegates', async () => {
    await svc.revokeGrant('t1', 'u1', 'MENTORSHIP' as never, { r: 1 } as never);
    expect(grants.revokePurposeGrant).toHaveBeenCalledWith(
      deps,
      ctx,
      'MENTORSHIP',
      { r: 1 },
    );
  });

  it('putVisibility / revokeVisibility delegate with the field', async () => {
    await svc.putVisibility('t1', 'u1', 'EMAIL' as never, { ...win } as never);
    expect(vis.putFieldVisibility).toHaveBeenCalledWith(
      deps,
      ctx,
      'EMAIL',
      winDates,
    );
    await svc.revokeVisibility('t1', 'u1', 'EMAIL' as never, { v: 1 } as never);
    expect(vis.revokeFieldVisibility).toHaveBeenCalledWith(deps, ctx, 'EMAIL', {
      v: 1,
    });
  });

  it('publish transitions to PUBLISHED with a grant window', async () => {
    await svc.publish('t1', 'u1', {
      intent_id: 'i',
      expected_version: 2,
      expected_grant_version: 3,
      audience: 'ALUMNI',
      ...win,
    } as never);
    expect(dir.transitionDirectory).toHaveBeenCalledWith(
      deps,
      ctx,
      'PUBLISHED',
      {
        intent_id: 'i',
        expected_version: 2,
        expected_grant_version: 3,
        grant: { audience: 'ALUMNI', ...winDates },
      },
    );
  });

  it('withdraw transitions to WITHDRAWN', async () => {
    await svc.withdraw('t1', 'u1', { intent_id: 'i' } as never);
    expect(dir.transitionDirectory).toHaveBeenCalledWith(
      deps,
      ctx,
      'WITHDRAWN',
      { intent_id: 'i' },
    );
  });

  it('putContact delegates with the kind', async () => {
    await svc.putContact('t1', 'u1', 'EMAIL' as never, { value: 'a' } as never);
    expect(contacts.putContactPoint).toHaveBeenCalledWith(deps, ctx, 'EMAIL', {
      value: 'a',
    });
  });

  it('free text writes map text/entries to body', async () => {
    await svc.putBiography('t1', 'u1', { text: 'bio' } as never);
    expect(fields.putFreeText).toHaveBeenCalledWith(deps, ctx, 'BIO', {
      text: 'bio',
      body: 'bio',
    });
    await svc.putAchievements('t1', 'u1', { entries: ['a'] } as never);
    expect(fields.putFreeText).toHaveBeenCalledWith(deps, ctx, 'ACHIEVEMENTS', {
      entries: ['a'],
      body: ['a'],
    });
  });

  it('putExternalLink delegates', async () => {
    await svc.putExternalLink('t1', 'u1', { url: 'https://x' } as never);
    expect(fields.putExternalLink).toHaveBeenCalledWith(deps, ctx, {
      url: 'https://x',
    });
  });
});
