import { Prisma } from '@prisma/client';
import { toPolicyVersionDto } from './academic-structure.helper';

describe('policy version status map', () => {
  it('keeps string status labels and drops other json values', () => {
    const dto = toPolicyVersionDto({
      id: 'pol', organization_id: 'sch', version: 1,
      effective_from: new Date('2026-01-01T00:00:00.000Z'),
      effective_to: null,
      rounding_policy: 'HALF_UP_2DP',
      required_total: new Prisma.Decimal('1'),
      weights: [{ component_key: 'cw', weight: '1' }],
      status_semantics: { open: 'shown', count: 2 },
      descriptor_profile_key: 'profile',
    });
    expect(dto.status_semantics).toEqual({ open: 'shown' });
  });
});
