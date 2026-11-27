import { ConflictException } from '@nestjs/common';
import {
  rethrowUniqueRace,
  writeEngagementCompletion,
  writeEngagementSchedule,
} from './alumni-contribution-engagement-write.helper';

const base = {
  tenantId: 't1',
  organizationId: 'o1',
  familyId: 'f1',
  actorUserId: 'u1',
  intentId: 'i1',
  requestDigest: 'd',
  expectedVersion: 1,
  relationshipVersionId: 'rv',
  calendar: { timezone: 'Africa/Nairobi', timezone_calendar_version: 'v1' },
};
const NOW = new Date('2026-11-01T00:00:00Z');

const depsWith = (count: number) => {
  const updateMany = jest.fn(async () => ({ count }));
  const tx = { alumni_contribution_families: { updateMany } };
  const prisma = {
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
  };
  return {
    deps: { prisma, audit: { logAwait: jest.fn() } } as never,
    updateMany,
    audit: undefined as never,
  };
};
const conflictCode = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(ConflictException);
    return (e as ConflictException).getResponse() as { code: string };
  }
  throw new Error('expected conflict');
};

describe('rethrowUniqueRace', () => {
  it('maps a P2002 unique race to a version conflict and rethrows anything else', () => {
    expect(() => rethrowUniqueRace({ code: 'P2002' })).toThrow(
      ConflictException,
    );
    const other = new Error('boom');
    expect(() => rethrowUniqueRace(other)).toThrow(other);
  });
});

describe('engagement writes lose cleanly', () => {
  it('schedule refuses when the family is no longer OFFERED in this tenant and school', async () => {
    const h = depsWith(0);
    expect(
      await conflictCode(
        writeEngagementSchedule(
          h.deps,
          { ...base, scheduledAt: NOW, engagementKind: 'MENTORSHIP' },
          NOW,
        ),
      ),
    ).toEqual({ code: 'contribution_state_conflict' });
    expect(h.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'f1',
          tenant_id: 't1',
          leaf_organization_id: 'o1',
          family: 'engagement',
          state: 'OFFERED',
        },
      }),
    );
  });

  it('completion refuses when the family is no longer SCHEDULED', async () => {
    const h = depsWith(0);
    expect(
      await conflictCode(
        writeEngagementCompletion(
          h.deps,
          { ...base, completionEvidenceRef: 'ev' },
          NOW,
        ),
      ),
    ).toEqual({ code: 'contribution_state_conflict' });
    expect(h.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          state: 'SCHEDULED',
          leaf_organization_id: 'o1',
        }),
      }),
    );
  });

  it('a unique-key race in the transaction surfaces as a version conflict for both writes', async () => {
    const prisma = {
      $transaction: jest.fn(async () => {
        throw Object.assign(new Error('u'), { code: 'P2002' });
      }),
    };
    const deps = { prisma, audit: { logAwait: jest.fn() } } as never;
    expect(
      await conflictCode(
        writeEngagementCompletion(
          deps,
          { ...base, completionEvidenceRef: 'ev' },
          NOW,
        ),
      ),
    ).toEqual({ code: 'contribution_version_conflict' });
    expect(
      await conflictCode(
        writeEngagementSchedule(
          deps,
          { ...base, scheduledAt: NOW, engagementKind: 'GUEST_SERVICE' },
          NOW,
        ),
      ),
    ).toEqual({ code: 'contribution_version_conflict' });
  });
});
