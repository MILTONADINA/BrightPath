import { serviceDriver } from './lms-quiz-acceptance.spec-helper';
import { ac0647 } from './lms-quiz-acceptance-scenarios.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { AssessmentsGradesService } from './assessments-grades.service';
import { GradesAssessmentsService } from '../grades/grades-assessments.service';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('assessment edit/release compare-and-set', () => {
  const ASSESSMENT = '11111111-1111-4111-8111-111111111111';
  const TENANT = '22222222-2222-4222-8222-222222222222';

  function statefulPrisma(forceReleaseAfterRead = false) {
    const rows = [
      {
        id: ASSESSMENT,
        tenant_id: TENANT,
        name: 'RELEASED-ORIGINAL-NAME',
        weight: 20,
        max_marks: 100,
        status: 'draft',
        class_section_id: null,
        subject_id: null,
        term_id: null,
        updated_at: new Date('2026-08-14T08:00:00.000Z'),
      },
    ];
    const editReadDraft = deferred();
    const releaseCommitted = deferred();

    const assessments = {
      findFirst: jest.fn(async ({ where }: any) => {
        const row = rows.find(
          (candidate) =>
            candidate.id === where.id &&
            candidate.tenant_id === where.tenant_id,
        );
        if (forceReleaseAfterRead && row?.status === 'draft') {
          editReadDraft.resolve();
        }
        return row ? { ...row } : null;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        if (forceReleaseAfterRead) await releaseCommitted.promise;
        const row = rows.find((candidate) => candidate.id === where.id);
        if (!row) throw new Error('assessment not found');
        Object.assign(row, data);
        return { ...row };
      }),
      updateManyAndReturn: jest.fn(async ({ where, data }: any) => {
        if (forceReleaseAfterRead) await releaseCommitted.promise;
        const row = rows.find(
          (candidate) =>
            candidate.id === where.id &&
            candidate.tenant_id === where.tenant_id,
        );
        if (!row || ['released', 'verified'].includes(row.status ?? '')) {
          return [];
        }
        Object.assign(row, data);
        return [{ ...row }];
      }),
    };
    // The edit now runs inside ONE transaction that first takes the parent-row
    // lock (`SELECT ... FOR UPDATE`) shared with grade writers, then re-asserts
    // the natural key, then does the compare-and-set. The fake therefore has to
    // expose `$transaction` (running the callback against this same client, as
    // an interactive transaction does) plus the raw channels the lock and the
    // advisory-lock claim use — otherwise the race is never exercised at all.
    const prisma = {
      assessments,
      grades: { count: jest.fn().mockResolvedValue(0) },
      subjects: { findFirst: jest.fn() },
      class_sections: { findFirst: jest.fn() },
      terms: { findFirst: jest.fn() },
      // The locking read sees the row as it stands when the transaction opens.
      $queryRaw: jest.fn(async () => {
        const row = rows[0];
        return row
          ? [
              {
                id: row.id,
                name: row.name,
                subject_id: row.subject_id,
                class_section_id: row.class_section_id,
                term_id: row.term_id,
                max_marks: row.max_marks,
              },
            ]
          : [];
      }),
      // pg_advisory_xact_lock for the natural-key claim.
      $executeRaw: jest.fn().mockResolvedValue(1),
    } as unknown as PrismaService & { $transaction: jest.Mock };
    (prisma as unknown as { $transaction: jest.Mock }).$transaction = jest.fn(
      async (fn: (tx: PrismaService) => Promise<unknown>) => fn(prisma),
    );

    const release = async () => {
      await editReadDraft.promise;
      rows[0].status = 'released';
      rows[0].name = 'RELEASED-ORIGINAL-NAME';
      rows[0].weight = 20;
      rows[0].updated_at = new Date('2026-08-14T08:05:00.000Z');
      releaseCommitted.resolve();
      return { ...rows[0] };
    };
    return { prisma, rows, release };
  }

  const variants = {
    assessments: (prisma: PrismaService, name: string, weight: number) =>
      new AssessmentsGradesService(prisma).update(ASSESSMENT, TENANT, {
        name,
        weight,
      } as never),
    grades: (prisma: PrismaService, name: string, weight: number) =>
      new GradesAssessmentsService(
        prisma,
        {} as never,
        {} as never,
      ).updateAssessment(ASSESSMENT, TENANT, { name, weight } as never),
  };

  it.each(Object.entries(variants))(
    '%s rejects edit E after release R commits and preserves released content',
    async (_name, edit) => {
      const db = statefulPrisma(true);

      const [edited, released] = await Promise.allSettled([
        edit(db.prisma, 'STALE-EDIT-WRITER-E-NAME', 77),
        db.release(),
      ]);

      expect(released.status).toBe('fulfilled');
      expect(edited).toMatchObject({
        status: 'rejected',
        reason: expect.objectContaining({
          message: 'Cannot update a released or verified assessment',
        }),
      });
      expect(db.rows).toHaveLength(1);
      expect(db.rows[0]).toMatchObject({
        status: 'released',
        name: 'RELEASED-ORIGINAL-NAME',
        weight: 20,
        max_marks: 100,
      });
    },
  );

  it.each(Object.entries(variants))(
    '%s still persists ordinary and sequential draft edits',
    async (_name, edit) => {
      const db = statefulPrisma();

      const first = await edit(db.prisma, 'FIRST-DRAFT-EDIT-NAME', 30);
      expect(first).toMatchObject({
        status: 'draft',
        name: 'FIRST-DRAFT-EDIT-NAME',
        weight: 30,
      });
      expect(db.rows).toHaveLength(1);

      const second = await edit(db.prisma, 'SECOND-DRAFT-EDIT-NAME', 40);
      expect(second).toMatchObject({
        status: 'draft',
        name: 'SECOND-DRAFT-EDIT-NAME',
        weight: 40,
      });
      expect(db.rows).toHaveLength(1);
      expect(db.rows[0]).toMatchObject({
        status: 'draft',
        name: 'SECOND-DRAFT-EDIT-NAME',
        weight: 40,
      });
    },
  );
});

/**
 * BPB-LMS-QUIZ-MODEL D3 server primitives (features/feature-71-lms-quiz-model.md, Test
 * Coverage Map): each case drives the real lms-quiz services on mocked Prisma
 * and asserts every sentence of its Gherkin scenario.
 */
describe('BPB-LMS-QUIZ-MODEL D3 server primitives', () => {
  it('BP-BLUEPRINT-0647-AC-001: Reorder questions after publishing a quiz version', () =>
    ac0647(serviceDriver));
});
