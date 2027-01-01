import { accessJourney } from './access-journey.spec-helper';

describe.each(['guardian_access', 'accommodations'])(
  '%s stored answers',
  (family) => {
    it.each(
      ['drafts', 'publication'].flatMap((path) =>
        ['revoked', 'school', 'factor'].map((reason) => `${path} ${reason}`),
      ),
    )('refuses %s at cache lookup', async (race) => {
      await expect(accessJourney(family, race)).resolves.toBe('denied');
    });
  },
);

it.each(['guardian_access', 'accommodations'])(
  'FR-009.b %s: the school nomination alone opens the real route, not a role label',
  async (family) => {
    // Missing nomination, admitted, published records, sibling, tenant, support.
    await expect(accessJourney(family)).resolves.toBe('403:200:2:403:403:403');
  },
);
