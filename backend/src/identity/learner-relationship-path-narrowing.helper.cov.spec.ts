import { PayloadTooLargeException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  IDENTITY_RELATIONSHIPS_FLAG_ENV,
  LIVE_SET_MAX_ROWS,
} from './learner-relationship-live-set.helper';
import {
  liveRelationshipExistsSql,
  narrowLearnersForPath,
  PATH_NARROWING_MAX_CANDIDATES,
} from './learner-relationship-path-narrowing.helper';

const ON = { [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on' };

describe('relationship path narrowing ceilings', () => {
  it('refuses a candidate list above the path ceiling', async () => {
    const ids = Array.from({ length: PATH_NARROWING_MAX_CANDIDATES + 1 }, (_, i) => `learner-${i}`);
    const reader = { guardians: { findMany: jest.fn() }, learner_relationships: { findMany: jest.fn() } };
    await expect(
      narrowLearnersForPath(reader as never, 'tenant-1', ['org-1'], 'user-1', ids, 'learner_summary', { env: ON }),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(reader.guardians.findMany).not.toHaveBeenCalled();
  });

  it('refuses a live relationship read that exceeds the row ceiling', async () => {
    const rows = Array.from({ length: LIVE_SET_MAX_ROWS + 1 }, (_, i) => ({ id: `row-${i}` }));
    const reader = {
      guardians: { findMany: jest.fn().mockResolvedValue([]) },
      organizations: { findMany: jest.fn() },
      learner_relationships: { findMany: jest.fn().mockResolvedValue(rows) },
    };
    await expect(
      narrowLearnersForPath(reader as never, 'tenant-1', ['org-1'], 'user-1', ['learner-1'], 'learner_summary', {
        env: ON,
      }),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(reader.learner_relationships.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 'tenant-1', organization_id: { in: ['org-1'] } }),
      }),
    );
  });

  it('emits AND FALSE when the decision time is not a date', () => {
    const sql = liveRelationshipExistsSql(
      'tenant-1',
      Prisma.sql`s.id`,
      Prisma.sql`s.organization_id`,
      Prisma.sql`u.id`,
      'learner_summary',
      { env: ON, at: new Date('not-a-date') },
    );
    expect(sql.strings.join('')).toContain('FALSE');
  });
});
