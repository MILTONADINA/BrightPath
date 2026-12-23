/**
 * AC2, registration policy family: every reader takes the publication in force
 * from the ledger. A draft, another school's or tenant's publication, a newer
 * row recorded outside the ledger and a withdrawn publication are not read.
 */
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { assertLoadKindsPublished } from './university-course-draft.helper';
import { currentWorkloadRule } from './university-lecturer-assignment.helper';
import { placementFacts } from './university-section-allocation.helper';
import { waitlistPolicy } from './university-waitlist.helper';
import {
  NOT_PUBLISHED,
  publishedVersion,
  recordedPublishedVersion,
} from './registration-policies/policy-read.helper';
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
import { UniversityRegistrationPoliciesController } from './university-registration-policies.controller';

// The BFF cookie intake is outside this spec: one test header stands in for it.
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (request: {
    headers: Record<string, string | undefined>;
  }) => request.headers['x-test-channel'] === 'bff',
}));

const leaf = { tenant_id: 'tenant', organization_id: 'school' };
const today = new Date('2030-06-01T00:00:00Z');
const start = new Date('2030-01-01T00:00:00Z');
const end = new Date('2031-01-01T00:00:00Z');

const fact = (
  family: string,
  revision: number,
  kind: string,
  over: Row = {},
): Row => ({
  ...leaf,
  id: `${family}-${revision}-${kind}`,
  family,
  programme_key: ['section', 'waitlist'].includes(family) ? 'bsc' : '',
  revision,
  kind,
  effective_from: start,
  effective_to: end,
  ...over,
});

const elsewhere = (family: string) => [
  fact(family, 9, 'published', { organization_id: 'sibling' }),
  fact(family, 8, 'published', { tenant_id: 'foreign' }),
];

/** Version 1 is the published one; 7 is newer and was never published. */
const versions = (value: (version: number) => Row): Row[] =>
  [1, 7].map((version) => ({
    ...leaf,
    id: `row-${version}`,
    programme_key: 'bsc',
    version,
    effective_from: start,
    ...value(version),
  }));

/** The in-memory double, resolved as the client the readers declare. */
async function database(family: string, facts: Row[]): Promise<PrismaService> {
  const useValue = buildTertiaryPrisma({
    tertiary_policy_facts: facts,
    tertiary_offering_publications: [
      { ...leaf, offering_id: 'offering', programme_key: 'bsc' },
    ],
    tertiary_workload_rule_versions: versions((v) => ({
      max_courses: v,
      max_credit_hundredths: v * 100,
    })),
    tertiary_section_policies: versions(() => ({ mode: 'learner_choice' })),
    tertiary_waitlist_policies: versions((v) => ({ offer_expiry_hours: v })),
    tertiary_registration_policies: versions((v) => ({
      load_limits: { [`kind${v}`]: 6 },
    })),
  });
  const module = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue }],
  }).compile();
  return module.get(PrismaService);
}

const READERS = [
  {
    family: 'workload',
    read: async (db: PrismaService) =>
      (await currentWorkloadRule(db, leaf, today)).version,
    refused: 0,
  },
  {
    family: 'section',
    read: async (db: PrismaService) =>
      (await placementFacts(db, leaf, 'offering', today)).policy.version,
    refused: 'SECTION_POLICY_UNCONFIGURED',
  },
  {
    family: 'waitlist',
    read: async (db: PrismaService) =>
      (await waitlistPolicy(db, leaf, 'offering', today)).offerExpiryHours,
    refused: 'WAITLIST_DISABLED',
  },
  {
    family: 'registration',
    read: async (db: PrismaService) => {
      // Only the published version declares `kind1`.
      await assertLoadKindsPublished(db, leaf, { kind1: 3 });
      return 1;
    },
    refused: 'COURSE_LOAD_POLICY_UNCONFIGURED',
  },
] as const;

beforeEach(() => jest.useFakeTimers().setSystemTime(today));
afterEach(() => jest.useRealTimers());

/** The services that read a policy directly: with rows but no publication of
 * their own school, each gets no version at all.
 */
it.each([
  ['browse', 'bsc'],
  ['late_transition', ''],
] as const)(
  '%s: a draft or another school publication gives no version',
  async (family, programme_key) => {
    const db = await database(family, [
      fact(family, 1, 'draft', { programme_key }),
      ...elsewhere(family),
    ]);
    await expect(
      publishedVersion(db, leaf, family, today, programme_key),
    ).resolves.toBe(NOT_PUBLISHED);
    await expect(recordedPublishedVersion(db, leaf, family, 1)).resolves.toBe(
      NOT_PUBLISHED,
    );
  },
);

describe.each(READERS)('$family reader', ({ family, read, refused }) => {
  const expectUnavailable = async (facts: Row[]) => {
    const result = read(await database(family, facts));
    if (typeof refused === 'number')
      await expect(result).resolves.toBe(refused);
    else
      await expect(result).rejects.toMatchObject({
        response: { code: refused },
      });
  };

  it('reads the published version, not a draft, another school or the newest row', async () => {
    const db = await database(family, [
      fact(family, 1, 'published'),
      fact(family, 7, 'draft'),
      ...elsewhere(family),
    ]);
    await expect(read(db)).resolves.toBe(1);
  });

  it('reads nothing from a draft or another school alone', async () => {
    await expectUnavailable([fact(family, 1, 'draft'), ...elsewhere(family)]);
  });

  it('does not fall back after a withdrawal or an expiry', async () => {
    await expectUnavailable([
      fact(family, 1, 'published'),
      fact(family, 2, 'withdrawn'),
    ]);
    await expectUnavailable([
      fact(family, 1, 'published', { effective_to: today }),
    ]);
  });
});

it('a signed manifest admits each registration policy route it lists and refuses the one it omits', async () => {
  const answers = await gatedRouteAnswers({
    imports: [UniversityLifecyclesModule],
    controllers: [UniversityRegistrationPoliciesController],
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
