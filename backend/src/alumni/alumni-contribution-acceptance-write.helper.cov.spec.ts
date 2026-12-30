import { ConflictException } from '@nestjs/common';
import {
  acceptedView,
  writeInKindAcceptance,
} from './alumni-contribution-acceptance-write.helper';

describe('acceptedView', () => {
  it('projects an accepted in-kind offer without a money amount', () => {
    expect(
      acceptedView('fam-1', {
        id: 'acc-1',
        version_no: 2,
        custody_outcome: 'held',
      }),
    ).toMatchObject({
      id: 'fam-1',
      acceptance_id: 'acc-1',
      acceptance_version: 2,
      state: 'ACCEPTED',
      custody_outcome: 'held',
    });
  });
});

describe('writeInKindAcceptance conflicts', () => {
  const input = {
    tenantId: 'tenant-test-1',
    organizationId: 'org-test-1',
    actorUserId: 'user-test-1',
    familyId: 'fam-1',
    policyVersionId: 'pol-1',
    relationshipVersionId: 'rel-1',
    intentId: 'idem-test-1',
    expectedVersion: 1 as number | undefined,
    calendar: { timezone: 'Africa/Nairobi', timezone_calendar_version: 'v1' },
  };

  function deps(tx: object) {
    return {
      prisma: { $transaction: (fn: (client: object) => unknown) => fn(tx) },
      audit: { logAwait: jest.fn() },
    };
  }

  it('refuses a stale expected version and a family that is no longer offered', async () => {
    const stale = {
      in_kind_acceptance_versions: {
        findFirst: jest.fn().mockResolvedValue({ version_no: 4 }),
      },
      alumni_contribution_families: { updateMany: jest.fn() },
    };
    await expect(
      writeInKindAcceptance(
        deps(stale) as never,
        input,
        new Date('2026-01-01T00:00:00Z'),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    const moved = {
      in_kind_acceptance_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      alumni_contribution_families: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    await expect(
      writeInKindAcceptance(
        deps(moved) as never,
        { ...input, expectedVersion: undefined },
        new Date('2026-01-01T00:00:00Z'),
      ),
    ).rejects.toMatchObject({
      response: { code: 'contribution_state_conflict' },
    });
  });

  it('maps a unique race to a version conflict', async () => {
    const tx = {
      in_kind_acceptance_versions: {
        findFirst: jest.fn().mockRejectedValue({ code: 'P2002' }),
      },
    };
    await expect(
      writeInKindAcceptance(
        deps(tx) as never,
        input,
        new Date('2026-01-01T00:00:00Z'),
      ),
    ).rejects.toMatchObject({
      response: { code: 'contribution_version_conflict' },
    });
  });
});
