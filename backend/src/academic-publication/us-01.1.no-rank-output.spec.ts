import {
  FORBIDDEN_GRADE_OUTPUT_KEYS,
  findForbiddenGradeKeys,
  toGradeVersionView,
} from './grade-version-view.helper';
import { Prisma } from '@prisma/client';

/** US-01.1: the version view allowlist excludes every rank-like field. */
describe('US-01.1 keep core grading free of rank, conduct, ability and progression', () => {
  it('never projects a forbidden key even when the row carries one', () => {
    const view = toGradeVersionView({
      id: 'v',
      assessment_id: 'a',
      learner_id: 'l',
      version: 1,
      state: 'PUBLISHED',
      source: 'REVIEW',
      value: new Prisma.Decimal(5),
      max_value: new Prisma.Decimal(10),
      base_version: null,
      supersedes_version_id: null,
      correction_of_version_id: null,
      appeal_id: null,
      reason: null,
      acted_by: 'u',
      acted_at: new Date(0),
      rank: 1,
      risk_label: 'high',
    } as never);
    expect(findForbiddenGradeKeys(view)).toEqual([]);
    expect(FORBIDDEN_GRADE_OUTPUT_KEYS).toEqual(
      expect.arrayContaining(['rank', 'ability', 'risk', 'progression']),
    );
  });
});
