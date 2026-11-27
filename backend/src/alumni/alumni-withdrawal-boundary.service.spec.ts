import { AlumniWithdrawalBoundaryService } from './alumni-withdrawal-boundary.service';
import type { FieldGrant } from '../common/graph-alumni-directory-mentorship-policy-helper';

const SCOPE = { tenantId: 't-1', organizationId: 'o-1', actorId: 'staff-1' };
const PAST = new Date('2020-01-01T00:00:00Z');

function svcWith(grants: FieldGrant[], suspended = false) {
  const port = {
    discoveryRecords: jest
      .fn()
      .mockResolvedValue(
        new Map([
          ['a-1', { alumniId: 'a-1', grants, discoverySuspended: suspended }],
        ]),
      ),
    currentPurposeGrant: jest.fn(),
  };
  return { svc: new AlumniWithdrawalBoundaryService(port), port };
}

const EMPLOYER: FieldGrant = {
  field: 'EMPLOYER',
  audience: 'STAFF',
  purpose: 'RECRUITMENT',
  windowStart: PAST,
  windowEnd: null,
  revokedAt: null,
};
const CHECK = {
  alumniId: 'a-1',
  field: 'EMPLOYER' as const,
  purpose: 'RECRUITMENT' as const,
  relationshipActive: true,
  producedAt: new Date(),
};

describe('AlumniWithdrawalBoundaryService (feature 45)', () => {
  it('FR-003 US-45.2 a queued communication is re-checked at dequeue after withdrawal', async () => {
    await expect(
      svcWith([EMPLOYER]).svc.dequeueAllowed(SCOPE, CHECK),
    ).resolves.toBe(true);
    await expect(
      svcWith([{ ...EMPLOYER, revokedAt: PAST }]).svc.dequeueAllowed(
        SCOPE,
        CHECK,
      ),
    ).resolves.toBe(false);
    await expect(
      svcWith([EMPLOYER], true).svc.dequeueAllowed(SCOPE, CHECK),
    ).resolves.toBe(false);
    await expect(
      svcWith([EMPLOYER]).svc.dequeueAllowed(SCOPE, {
        ...CHECK,
        relationshipActive: false,
      }),
    ).resolves.toBe(false);
  });

  it('US-45.2 a cache older than the restriction is unusable even if grants are live', async () => {
    const { svc, port } = svcWith([EMPLOYER]);
    const producedAt = new Date(Date.now() - 5_000);
    await expect(
      svc.cacheUsable(
        SCOPE,
        { ...CHECK, producedAt },
        new Date(Date.now() - 1_000),
      ),
    ).resolves.toBe(false);
    expect(port.discoveryRecords).not.toHaveBeenCalled();
    await expect(
      svc.cacheUsable(SCOPE, { ...CHECK, producedAt: new Date() }, null),
    ).resolves.toBe(true);
    expect(port.discoveryRecords.mock.calls[0].slice(0, 3)).toEqual([
      't-1',
      'o-1',
      ['a-1'],
    ]);
  });
});
