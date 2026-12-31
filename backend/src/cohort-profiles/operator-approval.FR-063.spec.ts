/**
 * Feature 30 FR-063: the access service holds the drafter rule itself, so a
 * grant binding that says yes to everything still admits no self-approval and
 * no approval without a drafter. Also the two ways the drafter record can be
 * unreadable.
 */
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import { releaseManifestDraft } from './operator-draft.helper';
import { OperatorDraftsService } from './operator-drafts.service';
import { built } from '../auth/role-grants/authority-source.di.spec-helper';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { PrismaService } from '../prisma/prisma.service';

const APPROVER = 'approver';
const content = releaseManifestDraft('{}');
const NOT_GRANTED = { code: 'PROFILE.CAPABILITY.NOT_GRANTED' };

function access(drafter?: () => Promise<string | undefined>) {
  const platformGranted = jest.fn(() => Promise.resolve(true));
  const service = new CohortProfilesAccessService(
    { platformGranted, tenantGranted: () => Promise.resolve(true) },
    { hasFreshElevation: () => Promise.resolve(true) },
    drafter ? { drafterFor: drafter } : undefined,
  );
  const approve = () =>
    service.requireApproval(APPROVER, 'release.manifest.admit', content, {});
  return { approve, platformGranted };
}

describe('FR-063 the approval check of the access service', () => {
  it.each([
    ['no drafter store', undefined],
    ['no stored drafter', () => Promise.resolve(undefined)],
    ['an empty drafter', () => Promise.resolve('')],
    ['the approver as drafter', () => Promise.resolve(APPROVER)],
  ])('refuses with %s before any grant is asked', async (_name, drafter) => {
    const w = access(drafter);
    await expect(w.approve()).rejects.toMatchObject(NOT_GRANTED);
    expect(w.platformGranted).not.toHaveBeenCalled();
  });

  it('hands another drafter to the grant source', async () => {
    const w = access(() => Promise.resolve('drafter'));
    await expect(w.approve()).resolves.toBeUndefined();
    expect(w.platformGranted).toHaveBeenCalledWith(
      APPROVER,
      'release.manifest.admit',
      'drafter',
    );
  });

  it('is refused when the step-up source answers anything but true', async () => {
    const answers = [false, 'yes', 1, undefined];
    for (const answer of answers) {
      const service = new CohortProfilesAccessService(
        {
          platformGranted: () => Promise.resolve(true),
          tenantGranted: () => Promise.resolve(false),
        },
        { hasFreshElevation: jest.fn().mockResolvedValue(answer) },
      );
      await expect(
        service.requireStepUp(APPROVER, 'profile.budget.record', {}),
      ).rejects.toMatchObject({ code: 'LIFECYCLE.STEP_UP.REQUIRED' });
    }
  });

  it('is refused by the shipped default step-up source', async () => {
    const service = new CohortProfilesAccessService({
      platformGranted: () => Promise.resolve(true),
      tenantGranted: () => Promise.resolve(false),
    });
    await expect(
      service.requireOperatorWrite(APPROVER, 'profile.budget.record', {
        headers: {},
      }),
    ).rejects.toMatchObject({ code: 'LIFECYCLE.STEP_UP.REQUIRED' });
  });

  it('names nobody when the drafter table cannot be read', async () => {
    const drafts = await built(
      OperatorDraftsService,
      {
        provide: AuthoritySourceResolver,
        useValue: { requireOperatorAtEffect: () => Promise.resolve() },
      },
      {
        provide: PrismaService,
        useValue: {
          platform_operator_drafts: {
            findFirst: () => Promise.reject(new Error('unreachable')),
          },
        },
      },
    );
    await expect(drafts.drafterFor(APPROVER, content)).resolves.toBeUndefined();
  });
});
