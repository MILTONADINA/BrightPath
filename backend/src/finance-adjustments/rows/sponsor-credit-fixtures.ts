import { Prisma } from '@prisma/client';
import { FinanceAdjustmentsSponsorCreditQueryDto } from '../dto/finance-adjustments-sponsor-credit.dto';
import { AidSponsorCreditsService } from '../aid-sponsor-credits.service';
import { AidAwardSponsorshipsService } from '../aid-award-sponsorships.service';
import { AidAwardsService } from '../aid-awards.service';
import { OTHER_SCHOOL, SCHOOL, TENANT } from './row-fixtures';

/**
 * In-memory stand-in for the Prisma surface the sponsor read, the sponsor link
 * write and the award decision use. It evaluates the exact predicates the
 * services send (tenant, school, decision, application, sponsorship link,
 * relationship, cursor), enforces the unique constraints the database
 * enforces, rolls a failed transaction back, and refuses (and records) any
 * model the services are not meant to touch (credits, invoices, ledgers), so
 * a missing predicate returns a row it must not and a stray write fails.
 */
export type Row = Record<string, unknown>;

export const SPONSOR = 'a0a0a0a0-0000-4a0a-8a0a-000000000001';
export const OTHER_SPONSOR = 'a0a0a0a0-0000-4a0a-8a0a-000000000002';
/** A second sponsor of the SAME learner as SPONSOR (two-sponsor scenario). */
export const SPONSOR_B = 'a0a0a0a0-0000-4a0a-8a0a-000000000003';
export const POLICY_ID = 'c0000000-0000-4000-8000-000000000700';
export const NEW_INTENT = 'd0000000-0000-4000-8000-000000000001';
export const NEW_INTENT_2 = 'd0000000-0000-4000-8000-000000000002';
export const NEW_INTENT_3 = 'd0000000-0000-4000-8000-000000000003';
export const OTHER_TENANT = '34343434-3434-4434-8434-343434343434';
const NOW = Date.now();
const PAST = new Date(NOW - 86_400_000 * 30);
const ENDED = new Date(NOW - 86_400_000);

export const uuid = (n: number): string =>
  `c0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** Learner ids by role in the scenario. */
export const L = {
  sponsored: uuid(101),
  unrelated: uuid(102),
  siblingSchool: uuid(103),
  ended: uuid(104),
  disputed: uuid(105),
  wrongPurpose: uuid(106),
  otherTenant: uuid(107),
  declined: uuid(108),
  noCredits: uuid(109),
} as const;

/** Award (decision) ids by learner. */
export const AWARD = {
  sponsored: uuid(201),
  unrelated: uuid(202),
  siblingSchool: uuid(203),
  ended: uuid(204),
  disputed: uuid(205),
  wrongPurpose: uuid(206),
  otherTenant: uuid(207),
  declined: uuid(208),
  noCredits: uuid(209),
} as const;

const SECRET_FIELDS = {
  obligation_id: 'OBLIGATION-SECRET',
  applied_by: 'APPLIED-BY-SECRET',
  intent_id: 'INTENT-SECRET',
  request_digest: 'DIGEST-SECRET',
};

/** Relationship ids by learner key (one relationship per learner). */
export const REL = {
  sponsored: uuid(501),
  unrelated: uuid(502),
  siblingSchool: uuid(503),
  ended: uuid(504),
  disputed: uuid(505),
  wrongPurpose: uuid(506),
  otherTenant: uuid(507),
  declined: uuid(508),
  noCredits: uuid(509),
  /** SPONSOR_B's relationship with the SAME learner as `sponsored`. */
  sponsorB: uuid(510),
} as const;

/** Extra awards of the two-sponsor scenario, all for L.sponsored. */
export const AWARD_TWO = {
  rival: uuid(221),
  unlinked: uuid(222),
  shared: uuid(223),
} as const;

export interface SponsorWorldOptions {
  /** Add SPONSOR_B and the rival, unlinked and shared awards of one learner. */
  twoSponsors?: boolean;
  /** Make every audit_logs write fail, as a database outage would. */
  failAudit?: boolean;
}

function relationship(
  key: keyof typeof REL,
  learner: string,
  over: Row = {},
): Row {
  return {
    id: REL[key],
    tenant_id: TENANT,
    organization_id: SCHOOL,
    learner_id: learner,
    party_type: 'principal',
    party_id: SPONSOR,
    purpose: 'sponsor',
    state: 'active',
    effective_from: PAST,
    effective_to: null,
    ...over,
  };
}

/** An omitted predicate filters nothing, as in Prisma. */
function eq(value: unknown, wanted: unknown): boolean {
  if (wanted === undefined) return true;
  const list =
    typeof wanted === 'object' &&
    wanted !== null &&
    'in' in wanted &&
    Array.isArray(wanted.in)
      ? wanted.in
      : undefined;
  return list ? list.includes(value) : value === wanted;
}

function allEq(row: Row, where: Row | undefined, skip: string[] = []): boolean {
  return Object.entries(where ?? {}).every(
    ([key, wanted]) => skip.includes(key) || eq(row[key], wanted),
  );
}

function uniqueViolation(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

export function sponsorWorld(options: SponsorWorldOptions = {}) {
  const keys = Object.keys(L) as Array<keyof typeof L>;
  const relationships: Row[] = [
    relationship('sponsored', L.sponsored),
    relationship('siblingSchool', L.siblingSchool, {
      organization_id: OTHER_SCHOOL,
    }),
    relationship('ended', L.ended, { effective_to: ENDED }),
    relationship('disputed', L.disputed, { state: 'disputed' }),
    relationship('unrelated', L.unrelated, { party_type: 'guardian' }),
    relationship('wrongPurpose', L.wrongPurpose, { purpose: 'payer' }),
    relationship('otherTenant', L.otherTenant, { tenant_id: OTHER_TENANT }),
    relationship('declined', L.declined),
    relationship('noCredits', L.noCredits),
  ];
  if (options.twoSponsors) {
    relationships.push(
      relationship('sponsorB', L.sponsored, { party_id: SPONSOR_B }),
    );
  }
  const learnerOf = (key: keyof typeof L): Row => ({
    tenant_id: key === 'otherTenant' ? OTHER_TENANT : TENANT,
    organization_id: key === 'siblingSchool' ? OTHER_SCHOOL : SCHOOL,
  });
  const applications: Row[] = keys.map((key) => ({
    id: `app-${key}`,
    student_id: L[key],
    policy_id: POLICY_ID,
    submitted_by: 'applicant',
    conflicted_reviewer_ids: [],
    ...learnerOf(key),
  }));
  const decisions: Row[] = keys.map((key, index) => ({
    id: AWARD[key],
    application_id: `app-${key}`,
    policy_id: POLICY_ID,
    outcome: key === 'declined' ? 'decline' : 'award',
    award_minor: 10000n,
    currency: 'USD',
    created_at: new Date(Date.UTC(2026, 9, 1 + index)),
    ...learnerOf(key),
  }));
  // Every award is linked to its own learner's relationship, so each scenario
  // below stays decided by the reason it names (relationship, scope, outcome).
  let linkSeq = 0;
  const sponsorships: Row[] = keys.map((key) => ({
    id: uuid(800 + (linkSeq += 1)),
    award_id: AWARD[key],
    sponsor_relationship_id: REL[key],
    created_by: 'finance',
    intent_id: uuid(900 + linkSeq),
    request_digest: 'x',
    created_at: new Date(Date.UTC(2026, 9, 1)),
    ...learnerOf(key),
  }));
  let n = 0;
  const credit = (
    key: keyof typeof L,
    minor: bigint,
    currency = 'USD',
    award: string = AWARD[key],
  ): Row => ({
    id: uuid(300 + (n += 1)),
    decision_id: award,
    amount_minor: minor,
    currency,
    created_at: new Date(Date.UTC(2026, 10, n)),
    ...learnerOf(key),
    ...SECRET_FIELDS,
  });
  const credits: Row[] = [
    credit('sponsored', 4000n),
    credit('sponsored', 2550n),
    credit('sponsored', 1000n),
    credit('unrelated', 9100n),
    credit('siblingSchool', 7700n),
    credit('ended', 6600n),
    credit('disputed', 5500n),
    credit('wrongPurpose', 4400n),
    credit('otherTenant', 3300n),
    credit('declined', 2200n),
  ];
  // Mis-scoped rows for the SAME sponsored learner AND the same relationship:
  // one in the sibling school and one in another tenant (each with its own
  // mis-scoped link). Only the service's own tenant and school predicates keep
  // them out; the learner and the link alone would admit them.
  const crossed: Array<[string, Row]> = [
    ['crossSchool', { tenant_id: TENANT, organization_id: OTHER_SCHOOL }],
    ['crossTenant', { tenant_id: OTHER_TENANT, organization_id: SCHOOL }],
  ];
  for (const [name, scope] of crossed) {
    applications.push({
      id: `app-${name}`,
      student_id: L.sponsored,
      policy_id: POLICY_ID,
      submitted_by: 'applicant',
      conflicted_reviewer_ids: [],
      ...scope,
    });
    decisions.push({
      id: uuid(400 + n),
      application_id: `app-${name}`,
      outcome: 'award',
      award_minor: 10000n,
      currency: 'USD',
      created_at: new Date(Date.UTC(2026, 9, 20)),
      ...scope,
    });
    sponsorships.push({
      id: uuid(800 + (linkSeq += 1)),
      award_id: uuid(400 + n),
      sponsor_relationship_id: REL.sponsored,
      created_by: 'finance',
      intent_id: uuid(900 + linkSeq),
      request_digest: 'x',
      created_at: new Date(Date.UTC(2026, 9, 20)),
      ...scope,
    });
    n += 1;
    credits.push({
      id: uuid(300 + n),
      decision_id: uuid(399 + n),
      amount_minor: 1234n,
      currency: 'USD',
      created_at: new Date(Date.UTC(2026, 10, 20 + n)),
      ...scope,
      ...SECRET_FIELDS,
    });
  }
  if (options.twoSponsors) {
    const extra: Array<[keyof typeof AWARD_TWO, bigint, string[]]> = [
      ['rival', 800n, [REL.sponsorB]],
      ['unlinked', 700n, []],
      ['shared', 600n, [REL.sponsored, REL.sponsorB]],
    ];
    for (const [name, minor, links] of extra) {
      applications.push({
        id: `app-${name}`,
        student_id: L.sponsored,
        policy_id: POLICY_ID,
        submitted_by: 'applicant',
        conflicted_reviewer_ids: [],
        ...learnerOf('sponsored'),
      });
      decisions.push({
        id: AWARD_TWO[name],
        application_id: `app-${name}`,
        policy_id: POLICY_ID,
        outcome: 'award',
        award_minor: 10000n,
        currency: 'USD',
        created_at: new Date(Date.UTC(2026, 9, 25)),
        ...learnerOf('sponsored'),
      });
      for (const rel of links) {
        sponsorships.push({
          id: uuid(800 + (linkSeq += 1)),
          award_id: AWARD_TWO[name],
          sponsor_relationship_id: rel,
          created_by: 'finance',
          intent_id: uuid(900 + linkSeq),
          request_digest: 'x',
          created_at: new Date(Date.UTC(2026, 9, 25)),
          ...learnerOf('sponsored'),
        });
      }
      credits.push(credit('sponsored', minor, 'USD', AWARD_TWO[name]));
    }
  }
  // One application with no decision yet, for the decide-with-sponsor path.
  applications.push({
    id: 'app-undecided',
    student_id: L.sponsored,
    policy_id: POLICY_ID,
    submitted_by: 'applicant',
    conflicted_reviewer_ids: [],
    ...learnerOf('sponsored'),
  });
  const policies: Row[] = [
    {
      id: POLICY_ID,
      version: 1,
      currency: 'USD',
      budget_minor: 100000000n,
      ...learnerOf('sponsored'),
    },
  ];
  const revocations: Row[] = [];
  const takes: number[] = [];
  const audits: Row[] = [];
  const writes: string[] = [];

  /** One decision against the `decision` predicate the service sends. */
  const decisionMatches = (decision: Row, d: Row): boolean => {
    const app = applications.find((x) => x.id === decision.application_id);
    const appOk = (a: Row | undefined) =>
      a === undefined || (!!app && allEq(app, a));
    // `revocations: { none: {} }` keeps only links with no appended revocation.
    const linkOk = (s: Row | undefined) =>
      s === undefined ||
      sponsorships.some((l) => {
        const some = (s as { some: Row }).some;
        const revoked = revocations.some((r) => r.sponsorship_id === l.id);
        return (
          l.award_id === decision.id &&
          allEq(l, some, ['revocations']) &&
          !(some.revocations !== undefined && revoked)
        );
      });
    const or = d.OR as Row[] | undefined;
    return (
      allEq(decision, d, ['application', 'sponsorships', 'OR']) &&
      appOk(d.application as Row | undefined) &&
      linkOk(d.sponsorships as Row | undefined) &&
      (!or ||
        or.some(
          (c) =>
            appOk(c.application as Row | undefined) &&
            linkOk(c.sponsorships as Row | undefined),
        ))
    );
  };

  const relationshipLive = (r: Row, where: Row): boolean => {
    const and = (where.AND as Row[]) ?? [];
    const effectiveTo = r.effective_to as Date | null;
    const to = (and[0].OR as Row[]).some((c) =>
      'effective_to' in c && c.effective_to === null
        ? effectiveTo === null
        : effectiveTo !== null &&
          effectiveTo.getTime() > (c.effective_to as { gt: Date }).gt.getTime(),
    );
    const parties = and[1]?.OR as Row[] | undefined;
    const party = parties
      ? parties.some(
          (c) => c.party_type === r.party_type && c.party_id === r.party_id,
        )
      : true;
    return to && party;
  };

  const refuse = (name: string) =>
    new Proxy(
      {},
      {
        get: (_model, method) => () => {
          if (/^(create|update|delete|upsert)/.test(String(method))) {
            writes.push(`${name}.${String(method)}`);
          }
          throw new Error(`unexpected access ${name}.${String(method)}`);
        },
      },
    );
  const withRefusal = <T extends object>(name: string, model: T): T =>
    new Proxy(model, {
      get: (inner, method) =>
        method in inner
          ? Reflect.get(inner, method)
          : (refuse(name) as Record<string | symbol, unknown>)[method],
    });

  let seq = 0;
  type Journal = Array<[Row[], Row]>;
  const build = (mine: Journal | null) => {
    const insert = (table: Row[], name: string, row: Row): Row => {
      writes.push(name);
      table.push(row);
      mine?.push([table, row]);
      return { ...row };
    };

    const api = {
      learner_relationships: {
        findMany: ({ where }: { where: Row }) =>
          Promise.resolve(
            relationships.filter(
              (r) =>
                r.tenant_id === where.tenant_id &&
                eq(r.organization_id, where.organization_id) &&
                eq(r.party_type, where.party_type) &&
                eq(r.party_id, where.party_id) &&
                r.purpose === where.purpose &&
                eq(r.state, where.state) &&
                (r.effective_from as Date).getTime() <=
                  (where.effective_from as { lte: Date }).lte.getTime() &&
                relationshipLive(r, where),
            ),
          ),
        findFirst: ({ where }: { where: Row }) =>
          Promise.resolve(relationships.find((r) => allEq(r, where)) ?? null),
      },
      aid_credits: withRefusal('aid_credits', {
        findMany: ({ where, take }: { where: Row; take: number }) => {
          takes.push(take);
          const d = where.decision as Row;
          const after = (where.id as { gt?: string } | undefined)?.gt;
          const found = credits
            .filter((c) => {
              const decision = decisions.find((x) => x.id === c.decision_id);
              return (
                !!decision &&
                eq(c.tenant_id, where.tenant_id) &&
                eq(c.organization_id, where.organization_id) &&
                (!after || (c.id as string) > after) &&
                decisionMatches(decision, d)
              );
            })
            .sort((x, y) => (x.id as string).localeCompare(y.id as string))
            .slice(0, take)
            .map((c) => ({
              id: c.id,
              decision_id: c.decision_id,
              amount_minor: c.amount_minor,
              currency: c.currency,
              created_at: c.created_at,
              decision: {
                created_at: decisions.find((x) => x.id === c.decision_id)
                  ?.created_at,
              },
            }));
          return Promise.resolve(found);
        },
      }),
      aid_applications: {
        findFirst: ({ where }: { where: Row }) =>
          Promise.resolve(applications.find((a) => allEq(a, where)) ?? null),
      },
      aid_policies: {
        findFirst: ({ where }: { where: Row }) =>
          Promise.resolve(policies.find((x) => allEq(x, where)) ?? null),
      },
      aid_decisions: {
        findFirst: ({ where, include }: { where: Row; include?: Row }) => {
          const row = decisions.find((x) => allEq(x, where));
          if (!row) return Promise.resolve(null);
          const app = applications.find((a) => a.id === row.application_id);
          return Promise.resolve(
            include?.application
              ? { ...row, application: { student_id: app?.student_id } }
              : { ...row },
          );
        },
        aggregate: ({ where }: { where: Row }) =>
          Promise.resolve({
            _sum: {
              award_minor: decisions
                .filter((x) => allEq(x, where))
                .reduce((sum, x) => sum + (x.award_minor as bigint), 0n),
            },
          }),
        create: ({ data }: { data: Row }) => {
          if (
            decisions.some(
              (x) =>
                x.application_id === data.application_id ||
                (x.tenant_id === data.tenant_id &&
                  x.intent_id === data.intent_id),
            )
          ) {
            return Promise.reject(uniqueViolation());
          }
          return Promise.resolve(
            insert(decisions, 'aid_decisions', {
              id: uuid(600 + (seq += 1)),
              created_at: new Date(Date.UTC(2026, 10, 28, 0, 0, seq)),
              ...data,
            }),
          );
        },
      },
      aid_award_sponsorships: {
        findFirst: ({ where, include }: { where: Row; include?: Row }) => {
          const row = sponsorships.find((x) => allEq(x, where));
          if (!row) return Promise.resolve(null);
          return Promise.resolve(
            include?.revocations
              ? {
                  ...row,
                  revocations: revocations
                    .filter((r) => r.sponsorship_id === row.id)
                    .map((r) => ({ id: r.id })),
                }
              : row,
          );
        },
        create: ({ data }: { data: Row }) => {
          if (
            sponsorships.some(
              (x) =>
                (x.award_id === data.award_id &&
                  x.sponsor_relationship_id === data.sponsor_relationship_id) ||
                (x.tenant_id === data.tenant_id &&
                  x.intent_id === data.intent_id),
            )
          ) {
            return Promise.reject(uniqueViolation());
          }
          return Promise.resolve(
            insert(sponsorships, 'aid_award_sponsorships', {
              id: uuid(700 + (seq += 1)),
              created_at: new Date(Date.UTC(2026, 10, 28, 0, 0, seq)),
              ...data,
            }),
          );
        },
      },
      aid_award_sponsorship_revocations: {
        findFirst: ({ where }: { where: Row }) =>
          Promise.resolve(revocations.find((x) => allEq(x, where)) ?? null),
        create: ({ data }: { data: Row }) => {
          if (
            revocations.some(
              (x) =>
                x.sponsorship_id === data.sponsorship_id ||
                (x.tenant_id === data.tenant_id &&
                  x.intent_id === data.intent_id),
            )
          ) {
            return Promise.reject(uniqueViolation());
          }
          return Promise.resolve(
            insert(revocations, 'aid_award_sponsorship_revocations', {
              id: uuid(750 + (seq += 1)),
              created_at: new Date(Date.UTC(2026, 10, 28, 0, 0, seq)),
              ...data,
            }),
          );
        },
      },
      audit_logs: {
        create: ({ data }: { data: Row }) => {
          if (options.failAudit) return Promise.reject(new Error('audit down'));
          insert(audits, 'audit_logs', { ...data });
          return Promise.resolve(data);
        },
        createMany: ({ data }: { data: Row[] }) => {
          if (options.failAudit) return Promise.reject(new Error('audit down'));
          for (const row of data) insert(audits, 'audit_logs', { ...row });
          return Promise.resolve({ count: data.length });
        },
      },
      $queryRaw: () => Promise.resolve([{ id: 'locked' }]),
    };
    return new Proxy(api, {
      get: (inner, name) =>
        name in inner
          ? (inner as Record<string | symbol, unknown>)[name]
          : (refuse(String(name)) as Record<string | symbol, unknown>)[name],
    });
  };
  // A failed transaction removes only the rows ITS OWN writes inserted, so two
  // interleaved transactions do not undo each other.
  const direct = build(null);
  const prisma = new Proxy(direct, {
    get: (inner, name) =>
      name === '$transaction'
        ? async (fn: (tx: typeof direct) => Promise<unknown>) => {
            const mine: Journal = [];
            try {
              return await fn(build(mine));
            } catch (error) {
              for (const [table, row] of mine) {
                table.splice(table.indexOf(row), 1);
              }
              throw error;
            }
          }
        : (inner as Record<string | symbol, unknown>)[name],
  });

  return {
    relationships,
    applications,
    decisions,
    sponsorships,
    revocations,
    credits,
    takes,
    audits,
    writes,
    SECRETS: Object.values(SECRET_FIELDS),
    service: new AidSponsorCreditsService(prisma as never),
    links: new AidAwardSponsorshipsService(prisma as never),
    awards: new AidAwardsService(prisma as never),
  };
}

export const query = (
  over: Partial<FinanceAdjustmentsSponsorCreditQueryDto> = {},
): FinanceAdjustmentsSponsorCreditQueryDto =>
  Object.assign(new FinanceAdjustmentsSponsorCreditQueryDto(), over);
