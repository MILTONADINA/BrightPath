/**
 * Feature 30 FR-057 / AS-R3-AC3: the manifest transition route over the real
 * drafter check and source resolver.
 */
import { Logger } from '@nestjs/common';
import { CohortProfileReleaseControlController } from '../../cohort-profiles/release-control.controller';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import { ReleaseControlReadService } from '../../cohort-profiles/release-control-read.service';
import { ReleaseManifestAdmissionService } from '../../cohort-profiles/release-manifest-admission.service';
import { ReleaseManifestTransitionService } from '../../cohort-profiles/release-manifest-transition.service';
import { manifestTransition } from '../../cohort-profiles/testing/operator-write.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  EFFECT_REACHED,
  built,
  double,
  reachedEffect,
  unused,
} from './authority-source.di.spec-helper';
import { AuthoritySourceResolver } from './authority-source.resolver';
import { ManifestTransitionAuthority } from './manifest-transition-authority';
import {
  NOW,
  OPERATOR_PERSON,
  authorityWorld,
} from './authority-source.world.spec-helper';

beforeAll(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const ID = '44444444-4444-4444-8444-444444444444';
const TARGETS = ['ACTIVE', 'SUSPENDED', 'REVOKED'] as const;
const NOT_GRANTED = { code: 'PROFILE.CAPABILITY.NOT_GRANTED' };

async function setup(admitter: string | null) {
  const world = authorityWorld();
  world.grant('release.manifest.transition');
  if (admitter) world.state.manifests[ID] = admitter;
  const transition = reachedEffect();
  const access = {
    requirePlatform: jest.fn(() => Promise.resolve()),
    requireStepUp: jest.fn(() => Promise.resolve()),
  };
  const controller = await built(
    CohortProfileReleaseControlController,
    double(CohortProfilesAccessService, access),
    double(ReleaseManifestTransitionService, { transition }),
    unused(ReleaseManifestAdmissionService),
    unused(ReleaseControlReadService),
    ManifestTransitionAuthority,
    {
      provide: PrismaService,
      useValue: {
        release_manifests: world.manifests,
        platform_operator_drafts: world.drafts,
      },
    },
    { provide: AuthoritySourceResolver, useValue: world.resolver },
  );
  const call = (target: (typeof TARGETS)[number]) =>
    controller.transition(
      { user: { sub: OPERATOR_PERSON } },
      { id: ID },
      manifestTransition(target),
    );
  return { call, transition, access, world };
}

describe('AS-R3-AC3 manifest transition route', () => {
  it.each(TARGETS)('refuses the admitter a move to %s', async (target) => {
    const { call, transition, access } = await setup(OPERATOR_PERSON);
    await expect(call(target)).rejects.toMatchObject(NOT_GRANTED);
    expect(transition).not.toHaveBeenCalled();
    // A port that would say yes is not what decides this route.
    expect(access.requirePlatform).not.toHaveBeenCalled();
  });

  it.each(TARGETS)('lets another operator move to %s', async (target) => {
    const { call, transition } = await setup('op-2');
    await expect(call(target)).rejects.toThrow(EFFECT_REACHED);
    expect(transition).toHaveBeenCalledWith(
      OPERATOR_PERSON,
      ID,
      manifestTransition(target),
    );
  });

  it('refuses a manifest with no stored admitter', async () => {
    const { call, transition } = await setup(null);
    await expect(call('ACTIVE')).rejects.toMatchObject(NOT_GRANTED);
    expect(transition).not.toHaveBeenCalled();
  });

  it('refuses when the manifest cannot be read', async () => {
    const { call, transition, world } = await setup('op-2');
    world.manifests.findUnique.mockRejectedValue(new Error('unreachable'));
    await expect(call('ACTIVE')).rejects.toMatchObject(NOT_GRANTED);
    expect(transition).not.toHaveBeenCalled();
  });

  it('refuses an operator the roster does not name', async () => {
    const { call, transition, world } = await setup('op-2');
    world.state.roster = null;
    await expect(call('ACTIVE')).rejects.toMatchObject({
      response: { code: 'OPERATOR_ROSTER_UNVERIFIED' },
    });
    expect(transition).not.toHaveBeenCalled();
  });
});
