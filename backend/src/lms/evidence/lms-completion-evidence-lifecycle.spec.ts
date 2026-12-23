import { actor, command, fixture, intent } from './lms-evidence.spec-helper';
import {
  LmsCompletionEvidenceLifecycleService,
  type AuthoritativeCompletion,
  type CompletionCommand,
} from './lms-completion-evidence-lifecycle.service';
import { computeLmsUnlockState } from '../lms-prerequisite-graph.helper';

const request: CompletionCommand = {
  ...command,
  courseId: 'course',
  moduleId: 'unit',
  learnerId: 'learner',
  outcomeRef: 'outcome-1',
  criterionVersion: 'criterion-1',
  sourceVersion: 'source-1',
};
const outcome: AuthoritativeCompletion = {
  ...request,
  tenantId: 't1',
  source: 'approved-assessment',
  evaluatedAt: new Date('2026-01-01'),
  state: 'complete',
};

describe('J186 authoritative completion evidence', () => {
  it('pins the approved criterion/source version, replays and appends a revocation without rewriting history', async () => {
    const f = fixture();
    const resolve = jest.fn(async () => outcome);
    const service = new LmsCompletionEvidenceLifecycleService(f.writer, {
      resolve,
    });
    const first = await service.record(actor, request);
    expect(await service.record(actor, request)).toEqual(first);
    expect(resolve).toHaveBeenCalledTimes(1);
    resolve.mockResolvedValueOnce({ ...outcome, state: 'revoked' });
    expect(
      await service.record(actor, {
        ...request,
        intentId: intent(2),
        baseVersion: 1,
      }),
    ).toEqual({ id: intent(2), version: 2, supersedesId: intent(1) });
    const evidence = f.tables.lms_completion_evidence.map((row) => ({
      module_id: String(row.module_id),
      evidence_version: Number(row.evidence_version),
      revoked: row.revoked_at !== null,
    }));
    expect(
      computeLmsUnlockState(
        ['unit', 'next'],
        [{ module_id: 'next', requires_module_id: 'unit' }],
        evidence,
        new Map(),
      ),
    ).toContainEqual({
      module_id: 'next',
      unlocked: false,
      blocked_by: ['unit'],
    });
    expect(f.tables.lms_completion_evidence[0].revoked_at).toBeNull();
    expect(f.tables.audit_logs[0].changes).toMatchObject({
      request: { criterionVersion: 'criterion-1', sourceVersion: 'source-1' },
    });
  });

  it('FR-014.a stamps the record with the database clock read after the school-locked approver check', async () => {
    const f = fixture();
    const calls: string[] = [];
    const database = new Date('2031-05-05T05:05:05.005Z');
    f.authority.isNamedApprover.mockImplementation(() => {
      calls.push('lock');
      return Promise.resolve(true);
    });
    f.tx.$queryRaw.mockImplementation(() => {
      calls.push('clock');
      return Promise.resolve([{ now: database }]);
    });
    await new LmsCompletionEvidenceLifecycleService(f.writer, {
      resolve: () => Promise.resolve(outcome),
    }).record(actor, request);
    expect(calls).toEqual(['lock', 'clock']);
    expect(f.tables.lms_completion_evidence[0].created_at).toEqual(database);
  });

  it('refuses missing institution criterion rather than treating browser progress as authoritative', async () => {
    const f = fixture();
    await expect(
      new LmsCompletionEvidenceLifecycleService(f.writer).record(
        actor,
        request,
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS_COMPLETION_CRITERION_NOT_AVAILABLE' },
    });
    expect(f.tables.lms_completion_evidence).toHaveLength(0);
  });

  it.each([
    { tenantId: 'other' },
    { organizationId: 'sibling' },
    { courseId: 'other' },
    { moduleId: 'other' },
    { learnerId: 'other' },
    { preparedBy: 'other' },
    { criterionVersion: 'other' },
    { sourceVersion: 'other' },
    { state: 'unknown' as const },
  ])('refuses mismatched or unknown upstream evidence %j', async (patch) => {
    const f = fixture();
    await expect(
      new LmsCompletionEvidenceLifecycleService(f.writer, {
        resolve: async () => ({ ...outcome, ...patch }),
      }).record(actor, request),
    ).rejects.toMatchObject({
      response: { code: 'LMS_COMPLETION_OUTCOME_NOT_AVAILABLE' },
    });
  });

  it.each([
    { source: '' },
    { source: 'x'.repeat(41) },
    { evaluatedAt: new Date('invalid') },
    { evaluatedAt: new Date('2100-01-01') },
  ])('refuses invalid source provenance %j', async (patch) => {
    const f = fixture();
    await expect(
      new LmsCompletionEvidenceLifecycleService(f.writer, {
        resolve: async () => ({ ...outcome, ...patch }),
      }).record(actor, request),
    ).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_INPUT_INVALID' },
    });
  });

  it.each(['course_offerings', 'course_units'])(
    'requires scoped live %s, no self-decision',
    async (table) => {
      const f = fixture();
      const service = new LmsCompletionEvidenceLifecycleService(f.writer, {
        resolve: async () => outcome,
      });
      await expect(
        service.record(actor, { ...request, learnerId: actor.personId }),
      ).rejects.toMatchObject({
        response: { code: 'LMS_EVIDENCE_SELF_APPROVAL' },
      });
      f.tables[table].length = 0;
      await expect(service.record(actor, request)).rejects.toMatchObject({
        response: { code: 'LMS_COMPLETION_OUTCOME_NOT_AVAILABLE' },
      });
      expect(f.tables.audit_logs).toHaveLength(0);
    },
  );

  it.each([
    { preparedBy: actor.personId.toUpperCase() },
    { learnerId: actor.personId.toUpperCase() },
  ])(
    'refuses self-approval typed in another case, even when the source echoes it: %j',
    async (patch) => {
      const f = fixture();
      const typed = { ...request, ...patch };
      await expect(
        new LmsCompletionEvidenceLifecycleService(f.writer, {
          resolve: async () => ({ ...outcome, ...patch }),
        }).record(actor, typed),
      ).rejects.toMatchObject({
        response: { code: 'LMS_EVIDENCE_SELF_APPROVAL' },
      });
      expect(f.tables.lms_completion_evidence).toHaveLength(0);
      expect(f.tables.audit_logs).toHaveLength(0);
    },
  );
});
