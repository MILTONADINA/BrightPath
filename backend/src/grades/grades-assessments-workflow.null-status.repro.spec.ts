import { GradesAssessmentsWorkflowService } from './grades-assessments-workflow.service';

/**
 * Adjudication repro (cycle-1 r1/r3/r4 NULL-status class; grades twin).
 * assessments.status is nullable. The assessments-side generic transition
 * now uses `status: null` as its CAS key, but the grades-side generic flip
 * (updateAssessmentStatus) maps NULL to 'draft' and CAS-matches
 * `status IN ('draft')`, which never matches a NULL row, so every attempt
 * returns 409 "changed concurrently".
 */
describe('grades-side generic status flip on a NULL-status assessment (repro)', () => {
  it('publishes a NULL-status assessment instead of returning 409 forever', async () => {
    const row: { id: string; tenant_id: string; status: string | null } = {
      id: 'a1',
      tenant_id: 't1',
      status: null,
    };
    // SQL-faithful CAS: `status IN (...)` never matches NULL; `status: null` does.
    const matches = (where: { status?: unknown }) => {
      const s = where.status as
        | { in?: Array<string | null> }
        | string
        | null
        | undefined;
      if (s && typeof s === 'object' && 'in' in s) {
        return (s.in ?? []).includes(row.status);
      }
      return s === row.status;
    };
    const assessments = {
      findFirst: jest.fn(async () => ({ ...row })),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { status?: unknown };
          data: { status: string };
        }) => {
          if (!matches(where)) return { count: 0 };
          row.status = data.status;
          return { count: 1 };
        },
      ),
    };
    const tx = { assessments, grades: { updateMany: jest.fn() } };
    const prisma = {
      assessments,
      $transaction: jest.fn(async (cb: (client: unknown) => unknown) => cb(tx)),
    } as never;
    const service = new GradesAssessmentsWorkflowService(
      prisma,
      { record: jest.fn() } as never,
    );

    await expect(
      service.updateAssessmentStatus('a1', 't1', 'published'),
    ).resolves.toMatchObject({ status: 'published' });
  });
});
