import { Prisma } from '@prisma/client';
import {
  keysetPage,
  parseStatusSemantics,
  parseWeights,
  toDefinitionVersion,
  toDefinitionVersionDto,
  toPolicyVersion,
  toPolicyVersionDto,
} from './academic-structure.helper';

const row = {
  id: 'pol-1',
  version: 1,
  effective_from: new Date('2026-01-02T00:00:00Z'),
  effective_to: null as Date | null,
  rounding_policy: 'HALF_EVEN',
  required_total: new Prisma.Decimal('1'),
  weights: [
    { component_key: 'cw', weight: '0.5000' },
    'bad',
    { component_key: 1, weight: '1' },
  ],
  status_semantics: { ABSENT: 'EXCLUDED', EXEMPT: 'OTHER', extra: 4 },
  organization_id: 'org-1',
  descriptor_profile_key: null,
};

describe('academic structure parsers', () => {
  it('keeps only well-formed weights and excluded statuses', () => {
    expect(parseWeights('nope' as never)).toEqual([]);
    expect(parseWeights(row.weights as never)).toEqual([
      { component_key: 'cw', weight: '0.5000' },
    ]);
    expect(parseStatusSemantics(null as never)).toEqual({});
    const policy = toPolicyVersion(row);
    expect(policy.effective_to).toBeNull();
    expect(policy.status_semantics.ABSENT).toBe('EXCLUDED');
    const dto = toPolicyVersionDto({
      ...row,
      effective_to: new Date('2026-06-01T00:00:00Z'),
    });
    expect(dto.effective_to).toBe('2026-06-01');
    expect(dto.status_semantics.ABSENT).toBe('EXCLUDED');
    expect(dto.status_semantics.extra).toBeUndefined();
    const empty = toPolicyVersionDto({
      ...row,
      status_semantics: [] as never,
      effective_to: null,
    });
    expect(empty.status_semantics).toEqual({});
  });

  it('pages and maps definition versions', () => {
    const identity = {
      id: 'def-1',
      organization_id: 'org-1',
      period_id: 'per-1',
      subject_id: 'sub-1',
      cohort_id: 'coh-1',
      component_key: 'cw',
    };
    const version = {
      version: 2,
      supersedes_version: 1,
      policy_version_id: 'pol-1',
      max_score: new Prisma.Decimal('10'),
      unit: 'point',
      weight: new Prisma.Decimal('1'),
      assessment_date: new Date('2026-03-01T00:00:00Z'),
    };
    expect(toDefinitionVersion(identity, version).assessment_date).toBe(
      '2026-03-01',
    );
    expect(
      toDefinitionVersionDto(identity, version).responsible_actor_ids,
    ).toEqual([]);
    const page = keysetPage([{ id: 'a' }, { id: 'b' }], 2, (item) => item.id);
    expect(page).toEqual({
      items: [{ id: 'a' }, { id: 'b' }],
      has_more: false,
      next_cursor: null,
    });
    const more = keysetPage([{ id: 'a' }], 0, (item) => item.id);
    expect(more.next_cursor).toBeNull();
  });
});
