import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { UniversityResearchDecisionService } from './university-research-decision.service';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import { isLatestAppointedExaminer } from './university-research-examiner-authority.helper';
import { evaluateDefenceDecision } from './research-examination.helper';
import { decisionDigest } from './university-research-defence.helper';
import { publishedResearchPolicies } from './university-governance-readers.spec-helper';
import {
  gatedRouteAnswers,
  refusedByOmission,
} from '../boarding/release-gate.spec-helper';
import {
  ids,
  lifecycleDatabase,
} from './university-lifecycles-http.spec-helper';
import { UniversityLifecyclesModule } from './university-lifecycles.module';
import { universityTestRequest } from './university-test-context.spec-helper';
import { UniversityQualificationFactsController } from './university-qualification-facts.controller';
import { UniversityQualificationPoliciesController } from './university-qualification-policies.controller';
import { UniversityResearchDecisionsController } from './university-research-decisions.controller';

// The BFF cookie intake is outside this spec: one test header stands in for it.
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (request: {
    headers: Record<string, string | undefined>;
  }) => request.headers['x-test-channel'] === 'bff',
}));

jest.mock('./university-research-project-scope.helper', () => ({
  loadProjectForCaller: jest.fn(),
}));
jest.mock('./university-research-examiner-authority.helper', () => ({
  isLatestAppointedExaminer: jest.fn(),
}));
jest.mock('./research-examination.helper', () => ({
  ...jest.requireActual('./research-examination.helper'),
  evaluateDefenceDecision: jest.fn(),
}));

const ctx = { tenantId: 't1', userId: 'u1' } as never;
const project = {
  id: 'p1',
  tenantId: 't1',
  organizationId: 's1',
  programId: 'pg1',
};
const dto = {
  intent_id: 'i1',
  defence_record_id: 'dr1',
  label: '  pass  ',
  reasons: [' sound '],
} as never;
const digest = decisionDigest('p1', dto);
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const record = { id: 'dr1', vocabulary_version: 'v1', attendance: 'attended' };

function setup() {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    research_defence_records: {
      findFirst: jest.fn().mockResolvedValue(record),
    },
    ...publishedResearchPolicies(),
    decision_vocabularies: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ version: 'v1', labels: ['pass'] }),
    },
    research_examination_decisions: { create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    ...tx,
    research_examination_decisions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: tx.research_examination_decisions.create,
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return {
    tx,
    prisma,
    svc: new UniversityResearchDecisionService(prisma as never),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (loadProjectForCaller as jest.Mock).mockResolvedValue(project);
  (isLatestAppointedExaminer as jest.Mock).mockResolvedValue(true);
  (evaluateDefenceDecision as jest.Mock).mockReturnValue({
    ok: true,
    vocabularyVersion: 'v1',
  });
});

describe('UniversityResearchDecisionService.issue', () => {
  it('refuses a caller who is not the latest appointed examiner, auditing the denial before any replay', async () => {
    const { prisma, svc } = setup();
    (isLatestAppointedExaminer as jest.Mock).mockResolvedValue(false);
    await expect(svc.issue(ctx, 'p1', dto)).rejects.toMatchObject({
      code: expect.stringContaining('AUTHORITY'),
    });
    expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'research.decision.denied',
      changes: { code: 'AUTHORITY_MISSING' },
      status: 'denied',
      school_id: 's1',
    });
    expect(
      prisma.research_examination_decisions.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('replays an identical committed decision and refuses another request under the intent', async () => {
    const { prisma, svc } = setup();
    prisma.research_examination_decisions.findFirst.mockResolvedValue({
      id: 'd1',
      project_id: 'p1',
      defence_record_id: 'dr1',
      label: 'pass',
      vocabulary_version: 'v1',
      created_at: new Date(),
      intent_digest: digest,
    });
    await expect(svc.issue(ctx, 'p1', dto)).resolves.toMatchObject({
      id: 'd1',
      label: 'pass',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    prisma.research_examination_decisions.findFirst.mockResolvedValue({
      id: 'd1',
      intent_digest: 'other',
    });
    await expect(svc.issue(ctx, 'p1', dto)).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
  });

  it('gives the verdict no vocabulary when the recorded one was never published', async () => {
    const { tx, svc } = setup();
    tx.research_policy_events.findFirst.mockResolvedValue(null);
    tx.research_examination_decisions.create.mockResolvedValue({
      id: 'd3',
      created_at: new Date(),
    });
    await svc.issue(ctx, 'p1', dto);
    expect(evaluateDefenceDecision).toHaveBeenCalledWith(
      expect.objectContaining({ vocabulary: null }),
    );
  });

  it('writes a trimmed decision under the project lock with an audit row', async () => {
    const { tx, svc } = setup();
    tx.research_examination_decisions.create.mockResolvedValue({
      id: 'd2',
      project_id: 'p1',
      defence_record_id: 'dr1',
      label: 'pass',
      vocabulary_version: 'v1',
      created_at: new Date('2026-05-01T00:00:00Z'),
    });
    await expect(svc.issue(ctx, 'p1', dto)).resolves.toMatchObject({
      id: 'd2',
      label: 'pass',
      vocabulary_version: 'v1',
    });
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(
      tx.research_defence_records.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 't1', project_id: 'p1', id: 'dr1' });
    expect(
      tx.decision_vocabularies.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 's1',
      programme_id: 'pg1',
      version: 'v1',
    });
    expect(evaluateDefenceDecision).toHaveBeenCalledWith(
      expect.objectContaining({
        label: 'pass',
        reasons: ['sound'],
        attendance: 'attended',
        issuerIsAppointedExaminer: true,
      }),
    );
    expect(
      tx.research_examination_decisions.create.mock.calls[0][0].data,
    ).toMatchObject({
      label: 'pass',
      reasons: ['sound'],
      issued_by: 'u1',
      intent_id: 'i1',
      intent_digest: digest,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'research.decision.issued',
      status: 'success',
    });
  });

  it('an unrecorded attendance value is evaluated as not_recorded (never assumed attended)', async () => {
    const { tx, svc } = setup();
    tx.research_defence_records.findFirst.mockResolvedValue({
      ...record,
      attendance: 'weird',
    });
    tx.research_examination_decisions.create.mockResolvedValue({
      id: 'd3',
      created_at: new Date(),
    });
    await svc.issue(ctx, 'p1', dto);
    expect(
      (evaluateDefenceDecision as jest.Mock).mock.calls[0][0].attendance,
    ).toBe('not_recorded');
  });

  it('a defence record that does not exist for the project is OUTCOME_NOT_ISSUED and audited', async () => {
    const { tx, svc } = setup();
    tx.research_defence_records.findFirst.mockResolvedValue(null);
    await expect(svc.issue(ctx, 'p1', dto)).rejects.toBeDefined();
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      changes: { code: 'OUTCOME_NOT_ISSUED' },
    });
    expect(tx.research_examination_decisions.create).not.toHaveBeenCalled();
  });

  it('a refused verdict is audited with its code and writes nothing', async () => {
    const { tx, svc } = setup();
    (evaluateDefenceDecision as jest.Mock).mockReturnValue({
      ok: false,
      code: 'RULE_NOT_CONFIGURED',
    });
    await expect(svc.issue(ctx, 'p1', dto)).rejects.toMatchObject({
      code: 'RESEARCH.RULE.NOT_CONFIGURED',
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      changes: { code: 'RULE_NOT_CONFIGURED' },
    });
    expect(tx.research_examination_decisions.create).not.toHaveBeenCalled();
  });

  it('maps a unique race to an intent conflict and rethrows other errors', async () => {
    const { tx, svc } = setup();
    tx.research_examination_decisions.create.mockRejectedValue(unique());
    await expect(svc.issue(ctx, 'p1', dto)).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    tx.research_examination_decisions.create.mockRejectedValue(
      new Error('boom'),
    );
    await expect(svc.issue(ctx, 'p1', dto)).rejects.toThrow('boom');
  });
});

it('a signed manifest admits each panel and qualification route it lists and refuses the one it omits', async () => {
  const answers = await gatedRouteAnswers({
    imports: [UniversityLifecyclesModule],
    controllers: [
      UniversityResearchDecisionsController,
      UniversityQualificationPoliciesController,
      UniversityQualificationFactsController,
    ],
    prisma: lifecycleDatabase().prisma,
    tenantId: ids.tenant,
    schoolId: ids.school,
    subjectId: ids.publisher,
    principal: () =>
      universityTestRequest(ids.tenant, ids.publisher, 'admin', ids.school),
    path: (template) =>
      template
        .replace(':family', 'lecturer_qualification')
        .replace(':id', ids.programme),
  });
  expect(answers.bindings).toHaveLength(13);
  // Listed: past both gate stages and into the handler's own validation.
  for (const listed of answers.listed) {
    expect(listed).toMatchObject({ refused: [], reached: 1 });
    expect(listed.status).not.toBe(503);
  }
  expect(answers.omitted).toEqual(refusedByOmission(answers.bindings));
});
