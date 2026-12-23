/**
 * AC2, examination/supervision/capstone policy family: readers take the
 * publication in force. A draft, another school's publication, a newer row
 * recorded outside the ledger and a withdrawn publication are not read.
 */
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import type { AssignSupervisorDto } from './dto/university-research-supervisor.dto';
import type { ResearchProjectInScope } from './university-research-project-scope.helper';
import { supervisionVerdict } from './research-supervisor-facts.helper';
import { capstonePresentationGate } from './university-research-capstone.helper';
import { appointedExaminerRule } from './university-research-review-receipt.helper';
import {
  buildTertiaryPrisma,
  type Row,
} from './university-tertiary-prisma.spec-helper';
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
import { UniversityResearchPoliciesController } from './university-research-policies.controller';

// The BFF cookie intake is outside this spec: one test header stands in for it.
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (request: {
    headers: Record<string, string | undefined>;
  }) => request.headers['x-test-channel'] === 'bff',
}));

const now = new Date('2030-06-01T00:00:00Z');
const start = new Date('2030-01-01T00:00:00Z');
const leaf = { tenant_id: 'tenant', organization_id: 'school' };
const project: ResearchProjectInScope = {
  id: 'project',
  tenantId: 'tenant',
  organizationId: 'school',
  programId: 'programme',
  studentId: 'student',
  supervisorId: 'supervisor',
  proposalVersion: 1,
};
const dto: AssignSupervisorDto = {
  intent_id: 'intent',
  supervisor_id: 'supervisor',
  proposal_version: 1,
  role: 'supervisor',
  reason: 'Institution appointment',
};

/** The in-memory double, resolved as the client the readers declare. */
async function typed(
  useValue: ReturnType<typeof buildTertiaryPrisma>,
): Promise<PrismaService> {
  const module = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue }],
  }).compile();
  return module.get(PrismaService);
}

const event = (
  family: string,
  revision: number,
  transition: string,
  over: Row = {},
): Row => ({
  ...leaf,
  programme_id: 'programme',
  id: `${family}-${revision}`,
  family,
  revision,
  transition,
  valid_from: start,
  valid_to: null,
  payload: { classification: 'capstone' },
  ...over,
});
const elsewhere = (family: string) => [
  event(family, 9, 'publish', {
    id: `${family}-sibling`,
    organization_id: 'sibling',
  }),
  event(family, 8, 'publish', {
    id: `${family}-foreign`,
    tenant_id: 'foreign',
  }),
];
/** `-1` is published; `-7` is a newer row that never was. */
const rows = (family: string, value: Row): Row[] =>
  [1, 7].map((version) => ({
    ...leaf,
    programme_id: 'programme',
    id: `${family}-${version}`,
    version,
    valid_from: start,
    valid_to: null,
    ...value,
  }));

function database(events: Row[]) {
  return buildTertiaryPrisma({
    research_policy_events: events,
    supervision_rules: rows('supervision_rules', {
      qualifications: [],
      capacity: 5,
      co_supervisor_allowed: true,
      requires_proposal_review: false,
    }),
    capstone_rules: rows('capstone_rules', {
      duration_days: 30,
      examiner_requirement: 'none',
      required_authorities: [],
      award_includes_assessment: true,
    }),
  });
}

const verdict = async (events: Row[]) =>
  supervisionVerdict(
    await typed(database(events)),
    'tenant',
    project,
    dto,
    now.getTime(),
  );
const gate = async (events: Row[]) =>
  capstonePresentationGate(await typed(database(events)), project, now);

const unpublished = (family: string) => [
  [] as Row[],
  [event(family, 1, 'draft'), ...elsewhere(family)],
  [event(family, 1, 'publish'), event(family, 2, 'withdraw')],
  [event(family, 1, 'publish', { valid_to: now })],
];

describe('examiner rule of an appointment', () => {
  const family = 'examiner_rules';
  const read = async (events: Row[], version: number) =>
    appointedExaminerRule(
      await typed(
        buildTertiaryPrisma({
          research_policy_events: events,
          examiner_rules: rows(family, {
            external_examiner_required: true,
            viva_required: true,
          }),
        }),
      ),
      'tenant',
      project,
      version,
    );

  it('stays on the appointed version after a later publication and a withdrawal', async () => {
    const events = [
      event(family, 1, 'publish'),
      event(family, 2, 'publish'),
      event(family, 3, 'withdraw'),
    ];
    await expect(read(events, 1)).resolves.not.toBeNull();
  });

  it('is nothing for a version that was never published in this school', async () => {
    await expect(
      read([event(family, 7, 'draft'), ...elsewhere(family)], 7),
    ).resolves.toBeNull();
    await expect(read([event(family, 1, 'publish')], 0)).resolves.toBeNull();
  });
});

describe('supervision rule reader', () => {
  const family = 'supervision_rules';

  it('reads the published rule, not a draft, another school or the newest row', async () => {
    await expect(
      verdict([
        event(family, 1, 'publish'),
        event(family, 7, 'draft'),
        ...elsewhere(family),
      ]),
    ).resolves.toMatchObject({ ok: true, ruleVersion: '1' });
  });

  it.each(unpublished(family).map((events, n) => [n, events] as const))(
    'refuses without a publication in force (case %s)',
    async (_n, events) => {
      await expect(verdict(events)).resolves.toMatchObject({
        ok: false,
        code: 'RULE_NOT_CONFIGURED',
      });
    },
  );
});

describe('capstone rule reader', () => {
  const family = 'capstone_rules';

  it.each(unpublished(family).map((events, n) => [n, events] as const))(
    'refuses without a publication in force (case %s)',
    async (_n, events) => {
      await expect(gate(events)).resolves.toMatchObject({
        ok: false,
        code: 'CAPSTONE_RULE_NOT_CONFIGURED',
      });
    },
  );

  it('lets only an explicit published non-capstone classification pass', async () => {
    const payload = { classification: 'non_capstone' };
    await expect(
      gate([event(family, 2, 'publish', { payload })]),
    ).resolves.toEqual({ ok: true });
    await expect(
      gate([event(family, 2, 'draft', { payload })]),
    ).resolves.toMatchObject({ ok: false });
  });

  it('applies the published capstone rule', async () => {
    // The rule is read and applied: the earlier steps are not done yet.
    await expect(gate([event(family, 1, 'publish')])).resolves.toMatchObject({
      ok: false,
      code: 'CAPSTONE_STEP_PENDING',
    });
  });
});

it('a signed manifest admits each research policy route it lists and refuses the one it omits', async () => {
  const answers = await gatedRouteAnswers({
    imports: [UniversityLifecyclesModule],
    controllers: [UniversityResearchPoliciesController],
    prisma: lifecycleDatabase().prisma,
    tenantId: ids.tenant,
    schoolId: ids.school,
    subjectId: ids.publisher,
    principal: () =>
      universityTestRequest(ids.tenant, ids.publisher, 'admin', ids.school),
    path: (template) =>
      template.replace(':family', 'workload').replace(':id', ids.programme),
  });
  expect(answers.bindings).toHaveLength(5);
  // Listed: past both gate stages and into the handler's own validation.
  for (const listed of answers.listed) {
    expect(listed).toMatchObject({ refused: [], reached: 1 });
    expect(listed.status).not.toBe(503);
  }
  expect(answers.omitted).toEqual(refusedByOmission(answers.bindings));
});
