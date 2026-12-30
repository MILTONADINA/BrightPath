jest.mock('./conduct-outcome-execution.policy', () => ({
  assertExecutionAllowed: jest.fn(),
}));

import { assertExecutionAllowed } from './conduct-outcome-execution.policy';
import { assertSanctionExecutable } from './conduct-outcome-execution.gate';

const allowed = assertExecutionAllowed as jest.Mock;

function prismaWith(hearing: unknown) {
  return {
    students: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'org' }),
    },
    disciplinary_hearings: { findFirst: jest.fn().mockResolvedValue(hearing) },
    conduct_policy_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ allowed_outcome_types: ['detention'] }),
    },
  } as any;
}
const base = {
  id: 's1',
  hearing_id: 'h1',
  incident_id: 'inc',
  student_id: 'stu',
  sanction_type: 'detention',
  approved_by: 'boss',
  approval_reference: 'ref',
};
const run = (
  sanction: Record<string, unknown>,
  hearing: unknown = { is_final: true, decision: 'substantiated' },
) =>
  assertSanctionExecutable(
    prismaWith(hearing),
    'tn',
    { ...base, ...sanction } as any,
    'exec',
    { protectedRightsConflict: false },
  );

beforeEach(() => allowed.mockClear());

describe('assertSanctionExecutable derives the interval and finding the policy sees', () => {
  it.each([
    [
      { start_date: '2026-03-01', end_date: new Date('2026-03-05T00:00:00Z') },
      '2026-03-01..2026-03-05',
    ],
    [{ start_date: '2026-03-01', duration_days: 3 }, '2026-03-01+3d'],
    [{ start_date: '2026-03-01' }, '2026-03-01..'],
    [{ start_date: 'not-a-date' }, ''],
  ])('%j -> %s', async (sanction, interval) => {
    await run(sanction);
    expect(allowed.mock.calls[0][0].outcome.localInterval).toBe(interval);
  });

  it('treats a final substantiated hearing as substantiated, scoped to tenant and school', async () => {
    const p = prismaWith({ is_final: true, decision: 'substantiated' });
    await assertSanctionExecutable(
      p,
      'tn',
      { ...base, start_date: '2026-03-01' } as any,
      'exec',
      { protectedRightsConflict: false },
    );
    expect(allowed.mock.calls[0][0].finding).toEqual({
      id: 'h1',
      status: 'substantiated',
    });
    expect(
      p.disciplinary_hearings.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 'tn',
      behavior_incidents: {
        tenant_id: 'tn',
        students: { organization_id: 'org' },
      },
    });
  });

  it('treats a dismissed hearing as dismissed and anything else as not substantiated', async () => {
    await run(
      { start_date: '2026-03-01' },
      { is_final: true, decision: 'dismissed' },
    );
    expect(allowed.mock.calls[0][0].finding).toEqual({
      id: 'h1',
      status: 'dismissed',
    });
    await run(
      { start_date: '2026-03-01' },
      { is_final: false, decision: 'substantiated' },
    );
    expect(allowed.mock.calls[1][0].finding).toEqual({
      id: 'h1',
      status: 'not_substantiated',
    });
    await run({ start_date: '2026-03-01' }, null);
    expect(allowed.mock.calls[2][0].finding).toEqual({
      id: 'h1',
      status: 'not_substantiated',
    });
  });

  it('refuses a sanction without a named approver before the policy runs, never coercing it to an empty id', async () => {
    for (const approvedBy of [null, undefined]) {
      const result = assertSanctionExecutable(
        prismaWith({ is_final: true, decision: 'substantiated' }),
        'tn',
        { ...base, start_date: '2026-03-01', approved_by: approvedBy } as any,
        null,
        { protectedRightsConflict: false },
      );
      await expect(result).rejects.toMatchObject({
        status: 422,
        response: { code: 'APPROVER_MISSING' },
      });
    }
    expect(allowed).not.toHaveBeenCalled();
  });
});
