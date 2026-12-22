/**
 * AC2, registration policy family: every reader takes the publication in force
 * from the ledger. A draft, another school's or tenant's publication, a newer
 * row recorded outside the ledger and a withdrawn publication are not read.
 */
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

function database(family: string, facts: Row[]) {
  return buildTertiaryPrisma({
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
}
type Db = ReturnType<typeof database>;

const READERS = [
  {
    family: 'workload',
    read: async (db: Db) =>
      (await currentWorkloadRule(db as never, leaf, today)).version,
    refused: 0,
  },
  {
    family: 'section',
    read: async (db: Db) =>
      (await placementFacts(db as never, leaf, 'offering', today)).policy
        .version,
    refused: 'SECTION_POLICY_UNCONFIGURED',
  },
  {
    family: 'waitlist',
    read: async (db: Db) =>
      (await waitlistPolicy(db as never, leaf, 'offering', today))
        .offerExpiryHours,
    refused: 'WAITLIST_DISABLED',
  },
  {
    family: 'registration',
    read: async (db: Db) => {
      // Only the published version declares `kind1`.
      await assertLoadKindsPublished(db as never, leaf, { kind1: 3 });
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
    const db = database(family, [
      fact(family, 1, 'draft', { programme_key }),
      ...elsewhere(family),
    ]);
    await expect(
      publishedVersion(db as never, leaf, family, today, programme_key),
    ).resolves.toBe(NOT_PUBLISHED);
    await expect(
      recordedPublishedVersion(db as never, leaf, family, 1),
    ).resolves.toBe(NOT_PUBLISHED);
  },
);

describe.each(READERS)('$family reader', ({ family, read, refused }) => {
  const expectUnavailable = async (facts: Row[]) => {
    const result = read(database(family, facts));
    if (typeof refused === 'number')
      await expect(result).resolves.toBe(refused);
    else
      await expect(result).rejects.toMatchObject({
        response: { code: refused },
      });
  };

  it('reads the published version, not a draft, another school or the newest row', async () => {
    const db = database(family, [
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
