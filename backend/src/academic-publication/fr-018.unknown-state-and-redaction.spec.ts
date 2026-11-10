import { Prisma } from '@prisma/client';
import {
  gradeTransitionFact,
  toGradeVersionView,
} from './grade-version-view.helper';

/** FR-018 (INV-TRUTH-015, INV-SEC-004/005): unknown shown as unknown; facts carry no grades. */
describe('FR-018 unknown state and redaction', () => {
  const row = {
    id: 'v1',
    tenant_id: 't',
    organization_id: 'o',
    assessment_id: 'a',
    learner_id: 'l',
    version: 1,
    state: 'DRAFT',
    source: 'PORTAL',
    value: null as Prisma.Decimal | null,
    max_value: new Prisma.Decimal(100),
    policy_version_id: null,
    base_version: null,
    supersedes_version_id: null,
    correction_of_version_id: null,
    appeal_id: null,
    reason: 'confidential remark',
    acted_by: 'u',
    acted_at: new Date(0),
    intent_id: 'i',
  };

  it('shows an unentered grade as NOT_ENTERED and never as zero', () => {
    const view = toGradeVersionView(row as never);
    expect(view.value).toBeNull();
    expect(view.value_status).toBe('NOT_ENTERED');
  });

  it('serializes decimals as strings', () => {
    const view = toGradeVersionView({
      ...row,
      value: new Prisma.Decimal('12.5'),
    } as never);
    expect(view).toMatchObject({
      value: '12.5',
      value_status: 'ENTERED',
      max_value: '100',
    });
  });

  it('builds log/event facts with ids and states only', () => {
    const fact = gradeTransitionFact({
      ...row,
      value: new Prisma.Decimal('77.25'),
    } as never);
    expect(Object.keys(fact).sort()).toEqual([
      'assessment_id',
      'grade_version_id',
      'state',
      'version',
    ]);
    expect(JSON.stringify(fact)).not.toContain('77.25');
    expect(JSON.stringify(fact)).not.toContain('confidential');
  });
});
