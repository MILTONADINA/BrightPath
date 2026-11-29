import { FinanceAdjustmentsSponsorCreditQueryDto } from '../dto/finance-adjustments-sponsor-credit.dto';
import { AidSponsorCreditsService } from '../aid-sponsor-credits.service';
import { OTHER_SCHOOL, SCHOOL, TENANT } from './row-fixtures';

/**
 * In-memory stand-in for the Prisma surface AidSponsorCreditsService uses. It
 * evaluates the exact predicates the service sends (tenant, school, decision,
 * application, learner set, cursor) and the learner_relationships live-set
 * predicates, so a missing predicate in the service returns a row it must not.
 */
export type Row = Record<string, unknown>;

export const SPONSOR = 'a0a0a0a0-0000-4a0a-8a0a-000000000001';
export const OTHER_SPONSOR = 'a0a0a0a0-0000-4a0a-8a0a-000000000002';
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

function relationship(learner: string, over: Row = {}): Row {
  return {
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
  return wanted === undefined || value === wanted;
}

function inSet(value: unknown, filter: unknown): boolean {
  const list = (filter as { in?: unknown[] } | undefined)?.in;
  return list ? list.includes(value) : true;
}

export function sponsorWorld() {
  const relationships: Row[] = [
    relationship(L.sponsored),
    relationship(L.siblingSchool, { organization_id: OTHER_SCHOOL }),
    relationship(L.ended, { effective_to: ENDED }),
    relationship(L.disputed, { state: 'disputed' }),
    relationship(L.unrelated, { party_type: 'guardian' }),
    relationship(L.wrongPurpose, { purpose: 'payer' }),
    relationship(L.otherTenant, { tenant_id: OTHER_TENANT }),
    relationship(L.declined),
    relationship(L.noCredits),
  ];
  const learnerOf = (key: keyof typeof L): Row => ({
    tenant_id: key === 'otherTenant' ? OTHER_TENANT : TENANT,
    organization_id: key === 'siblingSchool' ? OTHER_SCHOOL : SCHOOL,
  });
  const applications: Row[] = (Object.keys(L) as Array<keyof typeof L>).map(
    (key) => ({ id: `app-${key}`, student_id: L[key], ...learnerOf(key) }),
  );
  const decisions: Row[] = (Object.keys(L) as Array<keyof typeof L>).map(
    (key, index) => ({
      id: AWARD[key],
      application_id: `app-${key}`,
      outcome: key === 'declined' ? 'decline' : 'award',
      created_at: new Date(Date.UTC(2026, 9, 1 + index)),
      ...learnerOf(key),
    }),
  );
  let n = 0;
  const credit = (
    key: keyof typeof L,
    minor: bigint,
    currency = 'USD',
  ): Row => ({
    id: uuid(300 + (n += 1)),
    decision_id: AWARD[key],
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
  // Mis-scoped rows for the SAME sponsored learner: one in the sibling school
  // and one in another tenant. Only the service's own tenant and school
  // predicates keep them out; the learner set alone would admit them.
  const crossed: Array<[string, Row]> = [
    ['crossSchool', { tenant_id: TENANT, organization_id: OTHER_SCHOOL }],
    ['crossTenant', { tenant_id: OTHER_TENANT, organization_id: SCHOOL }],
  ];
  for (const [name, scope] of crossed) {
    applications.push({ id: `app-${name}`, student_id: L.sponsored, ...scope });
    decisions.push({
      id: uuid(400 + n),
      application_id: `app-${name}`,
      outcome: 'award',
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
  const takes: number[] = [];
  const audits: Row[] = [];
  const writes: string[] = [];

  const live = (r: Row, where: Row): boolean => {
    const and = (where.AND as Row[]) ?? [];
    const effectiveTo = r.effective_to as Date | null;
    const to = (and[0].OR as Row[]).some((c) =>
      'effective_to' in c && c.effective_to === null
        ? effectiveTo === null
        : effectiveTo !== null &&
          effectiveTo.getTime() > (c.effective_to as { gt: Date }).gt.getTime(),
    );
    const party = (and[1].OR as Row[]).some(
      (c) => c.party_type === r.party_type && c.party_id === r.party_id,
    );
    return to && party;
  };

  const api = {
    learner_relationships: {
      findMany: ({ where }: { where: Row }) =>
        Promise.resolve(
          relationships.filter(
            (r) =>
              r.tenant_id === where.tenant_id &&
              inSet(r.organization_id, where.organization_id) &&
              r.purpose === where.purpose &&
              inSet(r.state, where.state) &&
              (r.effective_from as Date).getTime() <=
                (where.effective_from as { lte: Date }).lte.getTime() &&
              live(r, where),
          ),
        ),
    },
    aid_credits: {
      findMany: ({ where, take }: { where: Row; take: number }) => {
        takes.push(take);
        const d = where.decision as Row;
        const a = d.application as Row;
        const after = (where.id as { gt?: string } | undefined)?.gt;
        const found = credits
          .filter((c) => {
            const decision = decisions.find((x) => x.id === c.decision_id);
            const app = applications.find(
              (x) => x.id === decision?.application_id,
            );
            return (
              !!decision &&
              !!app &&
              eq(c.tenant_id, where.tenant_id) &&
              eq(c.organization_id, where.organization_id) &&
              (!after || (c.id as string) > after) &&
              eq(decision.tenant_id, d.tenant_id) &&
              eq(decision.organization_id, d.organization_id) &&
              eq(decision.outcome, d.outcome) &&
              (!d.id || decision.id === d.id) &&
              eq(app.tenant_id, a.tenant_id) &&
              eq(app.organization_id, a.organization_id) &&
              inSet(app.student_id, a.student_id)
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
    },
    audit_logs: {
      create: ({ data }: { data: Row }) => {
        writes.push('audit_logs');
        audits.push({ ...data });
        return Promise.resolve(data);
      },
    },
  };

  return {
    relationships,
    credits,
    takes,
    audits,
    writes,
    SECRETS: Object.values(SECRET_FIELDS),
    service: new AidSponsorCreditsService(api as never),
  };
}

export const query = (
  over: Partial<FinanceAdjustmentsSponsorCreditQueryDto> = {},
): FinanceAdjustmentsSponsorCreditQueryDto =>
  Object.assign(new FinanceAdjustmentsSponsorCreditQueryDto(), over);
