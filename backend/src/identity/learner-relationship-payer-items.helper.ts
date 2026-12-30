import type { Prisma } from '@prisma/client';
import { PayloadTooLargeException } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  identityRelationshipsEnabled,
  LIVE_SET_MAX_ROWS,
  type RelationshipParty,
} from './learner-relationship-live-set.helper';
import {
  isRelationshipLive,
  PURPOSE_PROJECTIONS,
  type RelationshipPartyType,
  type RelationshipPurpose,
  type RelationshipState,
} from './learner-relationship.rules';

/**
 * Feature 21 FR-021 / US-21.9 / FR-024: payer per-item obligation read and
 * sponsor isolation, behind the server flag `identity.relationships`.
 *
 * For every obligation item (invoice) a payer-purpose party asks for, the
 * answer is EITHER the item OR one visible per-item refusal with a closed
 * reason (BP-BLUEPRINT-0253-R02-AC-001). Nothing is ever substituted: no zero
 * amount, no first relationship, no all-students default and no default
 * currency. Decimal money stays the exact database string and currencies are
 * never summed.
 *
 * Only a live `payer` relationship delegates obligations
 * (PURPOSE_PROJECTIONS.payer = delegated_obligations). A guardian or sponsor
 * relationship never does: a sponsor party receives obligation items only
 * when it separately holds its own live payer relationship (FR-024).
 *
 * This helper is read-only. It never writes relationships, guardian rows or
 * payments, so ending a payer or sponsor relationship cannot change guardian
 * authority or settled financial history through this path.
 *
 * Flag OFF: `resolvePayerObligationItems` returns null and callers keep the
 * legacy read byte-for-byte.
 */

export const PAYER_ITEM_REFUSAL_REASONS = [
  'currency_missing',
  'duplicate_payer_linkage',
  'enrolment_stale',
  'not_delegated',
] as const;
export type PayerItemRefusalReason =
  (typeof PAYER_ITEM_REFUSAL_REASONS)[number];

/** Most obligation items one request may name or one page may return. */
export const PAYER_ITEMS_MAX = 100;

/** Enrolment status that still binds a learner's obligations to a payer. */
const ENROLLED_STATUS = 'active';
const LIVE_STATES: readonly RelationshipState[] = ['active', 'narrowed'];
const ISO_CURRENCY = /^[A-Z]{3}$/;

export interface PayerObligationItem {
  invoice_id: string;
  invoice_number: string;
  learner_id: string;
  organization_id: string;
  currency: string;
  /** Exact Decimal strings; never coerced to numbers, never defaulted. */
  total_amount: string;
  amount_paid: string | null;
  balance: string | null;
  due_date: Date;
  status: string;
}

export interface PayerItemRefusal {
  /** The id exactly as the caller named it (or as enumerated). */
  invoice_id: string;
  reason: PayerItemRefusalReason;
}

export interface PayerObligationView {
  items: PayerObligationItem[];
  refusals: PayerItemRefusal[];
  /** List mode only: a delegated invoice exists beyond this page of 100. */
  more?: boolean;
}

export class IdentityPayerItemRefusalDto {
  @ApiProperty({ type: String, format: 'uuid' })
  invoice_id!: string;
  @ApiProperty({ enum: PAYER_ITEM_REFUSAL_REASONS })
  reason!: PayerItemRefusalReason;
}

/* ------------------------------------------------------------------ */
/* Pure evaluation (no I/O)                                            */
/* ------------------------------------------------------------------ */

export interface PayerRelationshipFact {
  organization_id: string;
  learner_id: string;
  party_type: RelationshipPartyType;
  party_id: string;
  purpose: RelationshipPurpose;
  state: RelationshipState;
  effective_from: Date;
  effective_to: Date | null;
}

export interface InvoiceFact {
  id: string;
  invoice_number: string;
  student_id: string;
  organization_id: string | null;
  currency: string | null;
  total_amount: unknown;
  amount_paid: unknown;
  balance: unknown;
  due_date: Date;
  status: string;
  deleted_at: Date | null;
}

export interface EnrolmentFact {
  id: string;
  organization_id: string;
  current_status: string | null;
  withdrawal_date: Date | null;
  deleted_at: Date | null;
}

export interface PayerEvaluationInput {
  tenantOrganizationIds: readonly string[];
  /** The requesting principal's own party records. */
  parties: readonly RelationshipParty[];
  /** Live-or-not payer-purpose rows for the candidate learners (all parties). */
  relationships: readonly PayerRelationshipFact[];
  invoices: readonly InvoiceFact[];
  enrolments: readonly EnrolmentFact[];
  /** Item ids the caller named, in request order; omitted = list mode. */
  requestedInvoiceIds?: readonly string[];
  at: Date;
}

/**
 * FR-024 invariant: the sponsor purpose projects neither obligations nor any
 * learner record (grades, family circumstances). Fails closed if a later edit
 * of PURPOSE_PROJECTIONS ever widens the sponsor purpose.
 */
export function assertSponsorProjectsNoObligations(): void {
  const sponsor = PURPOSE_PROJECTIONS.sponsor;
  if (sponsor.length !== 1 || sponsor[0] !== 'sponsorship_proof') {
    throw new Error(
      'FR-024 invariant broken: the sponsor purpose may project only the sponsorship proof',
    );
  }
  if (!PURPOSE_PROJECTIONS.payer.includes('delegated_obligations')) {
    throw new Error(
      'FR-021 invariant broken: delegated obligations belong to the payer purpose',
    );
  }
}

/** Exact Decimal string; null stays null (never a zero default). */
export function decimalString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && 'toString' in value) {
    return (value as { toString(): string }).toString();
  }
  return null;
}

function factIsLive(rel: PayerRelationshipFact, at: Date): boolean {
  return isRelationshipLive(
    {
      learner_id: rel.learner_id,
      party_type: rel.party_type,
      party_id: rel.party_id,
      purpose: rel.purpose,
      state: rel.state,
      effective_from: rel.effective_from,
      effective_to: rel.effective_to,
    },
    at,
  );
}

function enrolmentIsStale(
  enrolment: EnrolmentFact | undefined,
  invoiceOrg: string,
  at: Date,
): boolean {
  if (!enrolment) return true;
  if (enrolment.deleted_at) return true;
  if (enrolment.organization_id !== invoiceOrg) return true;
  if (enrolment.current_status !== ENROLLED_STATUS) return true;
  if (
    enrolment.withdrawal_date &&
    enrolment.withdrawal_date.getTime() <= at.getTime()
  ) {
    return true;
  }
  return false;
}

/**
 * One verdict per item, in a fixed precedence so a party learns nothing it
 * is not delegated for:
 *   1. not_delegated: unknown, deleted, school-less or out-of-scope item, or
 *      no live payer relationship of THIS principal for (learner, school).
 *      An unknown id and a foreign id answer identically (no oracle).
 *   2. duplicate_payer_linkage: more than one live payer relationship covers
 *      (learner, school); the payer is ambiguous and no "first" one is chosen.
 *   3. enrolment_stale: the learner is not currently enrolled in the item's
 *      school (withdrawn, transferred, soft-deleted, missing).
 *   4. currency_missing: no ISO 4217 currency on the item; none is defaulted.
 */
export function evaluatePayerObligationItems(
  input: PayerEvaluationInput,
): PayerObligationView {
  assertSponsorProjectsNoObligations();
  const orgs = new Set(input.tenantOrganizationIds);
  const partyKeys = new Set(
    input.parties.map((p) => `${p.party_type}:${p.party_id}`),
  );
  const ownLive = new Set<string>();
  const liveCount = new Map<string, number>();
  for (const rel of input.relationships) {
    // Only the payer purpose delegates obligations; sponsor/guardian rows are
    // ignored even if a widened query returned them.
    if (rel.purpose !== 'payer') continue;
    if (!orgs.has(rel.organization_id)) continue;
    if (!factIsLive(rel, input.at)) continue;
    const key = `${rel.organization_id}:${rel.learner_id}`;
    liveCount.set(key, (liveCount.get(key) ?? 0) + 1);
    if (partyKeys.has(`${rel.party_type}:${rel.party_id}`)) ownLive.add(key);
  }
  const invoiceById = new Map(input.invoices.map((i) => [i.id, i]));
  const enrolmentById = new Map(input.enrolments.map((e) => [e.id, e]));
  const ids = input.requestedInvoiceIds
    ? [...new Set(input.requestedInvoiceIds)]
    : input.invoices.map((i) => i.id);

  const view: PayerObligationView = { items: [], refusals: [] };
  for (const id of ids) {
    const inv = invoiceById.get(id);
    const org = inv?.organization_id ?? null;
    const key = inv && org ? `${org}:${inv.student_id}` : null;
    if (!inv || !org || inv.deleted_at || !orgs.has(org) || !key) {
      view.refusals.push({ invoice_id: id, reason: 'not_delegated' });
      continue;
    }
    if (!ownLive.has(key)) {
      view.refusals.push({ invoice_id: id, reason: 'not_delegated' });
      continue;
    }
    if ((liveCount.get(key) ?? 0) > 1) {
      view.refusals.push({ invoice_id: id, reason: 'duplicate_payer_linkage' });
      continue;
    }
    if (enrolmentIsStale(enrolmentById.get(inv.student_id), org, input.at)) {
      view.refusals.push({ invoice_id: id, reason: 'enrolment_stale' });
      continue;
    }
    const currency = typeof inv.currency === 'string' ? inv.currency : '';
    const total = decimalString(inv.total_amount);
    if (!ISO_CURRENCY.test(currency) || total === null) {
      // A missing amount is refused under the same visible item refusal as a
      // missing currency: the obligation cannot be presented or settled.
      view.refusals.push({ invoice_id: id, reason: 'currency_missing' });
      continue;
    }
    view.items.push({
      invoice_id: inv.id,
      invoice_number: inv.invoice_number,
      learner_id: inv.student_id,
      organization_id: org,
      currency,
      total_amount: total,
      amount_paid: decimalString(inv.amount_paid),
      balance: decimalString(inv.balance),
      due_date: inv.due_date,
      status: inv.status,
    });
  }
  return view;
}

/* ------------------------------------------------------------------ */
/* Read path (tenant AND organization predicates on every query)        */
/* ------------------------------------------------------------------ */

export type PayerItemsReader = Pick<
  Prisma.TransactionClient,
  'learner_relationships' | 'invoices' | 'students'
>;

export interface PayerObligationQuery {
  tenantId: string;
  /** The tenant's leaf schools resolved by the server; empty means nothing. */
  organizationIds: readonly string[];
  parties: readonly RelationshipParty[];
  /** Explicit items (max 100). Omitted: list delegated items, bounded. */
  invoiceIds?: readonly string[];
  /** List mode keyset cursor: invoices with id > cursor. */
  cursor?: string;
  at?: Date;
}

const INVOICE_SELECT = {
  id: true,
  invoice_number: true,
  student_id: true,
  organization_id: true,
  currency: true,
  total_amount: true,
  amount_paid: true,
  balance: true,
  due_date: true,
  status: true,
  deleted_at: true,
} as const;

function tooManyItems(): DomainException {
  return new DomainException(
    ErrorCode.RELATIONSHIP_INVALID,
    `At most ${PAYER_ITEMS_MAX} obligation items may be requested at once.`,
  );
}

async function readPayerRelationships(
  reader: PayerItemsReader,
  tenantId: string,
  orgs: string[],
  at: Date,
  where: Prisma.learner_relationshipsWhereInput,
): Promise<PayerRelationshipFact[]> {
  const rows = await reader.learner_relationships.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: orgs },
      purpose: 'payer',
      state: { in: [...LIVE_STATES] },
      effective_from: { lte: at },
      AND: [
        { OR: [{ effective_to: null }, { effective_to: { gt: at } }] },
        where,
      ],
    },
    select: {
      tenant_id: true,
      organization_id: true,
      learner_id: true,
      party_type: true,
      party_id: true,
      purpose: true,
      state: true,
      effective_from: true,
      effective_to: true,
    },
    orderBy: [{ learner_id: 'asc' }, { id: 'asc' }],
    take: LIVE_SET_MAX_ROWS + 1,
  });
  if (rows.length > LIVE_SET_MAX_ROWS) {
    throw new PayloadTooLargeException(
      'The payer relationship set exceeded its ceiling; narrow the request',
    );
  }
  return rows
    .filter(
      (r) =>
        r.tenant_id === tenantId &&
        r.purpose === 'payer' &&
        orgs.includes(r.organization_id),
    )
    .map((r) => ({
      organization_id: r.organization_id,
      learner_id: r.learner_id,
      party_type: r.party_type as RelationshipPartyType,
      party_id: r.party_id,
      purpose: r.purpose as RelationshipPurpose,
      state: r.state as RelationshipState,
      effective_from: r.effective_from,
      effective_to: r.effective_to,
    }));
}

/**
 * Per-item payer view. Returns null when the flag is OFF (legacy path).
 * An unanswerable query (no school, no party) answers with no items: in
 * explicit mode every named item is refused `not_delegated`.
 */
/** Distinct (learner, school) pairs of the principal's live payer relationships. */
export function delegatedPairs(
  own: readonly { learner_id: string; organization_id: string }[],
): { student_id: string; organization_id: string }[] {
  const seen = new Map<
    string,
    { student_id: string; organization_id: string }
  >();
  for (const r of own) {
    seen.set(`${r.organization_id}:${r.learner_id}`, {
      student_id: r.learner_id,
      organization_id: r.organization_id,
    });
  }
  return [...seen.values()];
}

export async function resolvePayerObligationItems(
  reader: PayerItemsReader,
  q: PayerObligationQuery,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<PayerObligationView | null> {
  if (!identityRelationshipsEnabled(env)) return null;
  assertSponsorProjectsNoObligations();
  const at = q.at ?? new Date();
  const requested = q.invoiceIds ? [...new Set(q.invoiceIds)] : undefined;
  if (requested && requested.length > PAYER_ITEMS_MAX) throw tooManyItems();
  const orgs = [...new Set(q.organizationIds)];
  const deny = (): PayerObligationView => ({
    items: [],
    refusals: (requested ?? []).map((invoice_id) => ({
      invoice_id,
      reason: 'not_delegated' as const,
    })),
  });
  if (!q.tenantId || orgs.length === 0 || q.parties.length === 0) return deny();
  if (requested && requested.length === 0) return deny();

  // The principal's own live payer relationships bound the learner set.
  const own = await readPayerRelationships(reader, q.tenantId, orgs, at, {
    OR: q.parties.map((p) => ({
      party_type: p.party_type,
      party_id: p.party_id,
    })),
  });
  const learnerIds = [...new Set(own.map((r) => r.learner_id))];
  if (learnerIds.length === 0) return deny();

  const invoices = await reader.invoices.findMany({
    where: {
      tenant_id: q.tenantId,
      organization_id: { in: orgs },
      deleted_at: null,
      ...(requested
        ? { id: { in: requested } }
        : {
            // List mode reads only (learner, school) pairs with a live payer
            // relationship, so an undelegated invoice is never read and can
            // never reach the response or the keyset cursor.
            OR: delegatedPairs(own),
            ...(q.cursor ? { id: { gt: q.cursor } } : {}),
          }),
    },
    select: INVOICE_SELECT,
    orderBy: { id: 'asc' },
    // One probe row past the page tells a full page from a longer list.
    take: PAYER_ITEMS_MAX + 1,
  });
  const more = invoices.length > PAYER_ITEMS_MAX;
  const page = invoices.slice(0, PAYER_ITEMS_MAX);
  const involved = [...new Set(page.map((i) => i.student_id).filter(Boolean))];
  const [all, enrolments] = await Promise.all([
    involved.length === 0
      ? Promise.resolve([] as PayerRelationshipFact[])
      : readPayerRelationships(reader, q.tenantId, orgs, at, {
          learner_id: { in: involved },
        }),
    involved.length === 0
      ? Promise.resolve([] as EnrolmentFact[])
      : reader.students.findMany({
          where: {
            tenant_id: q.tenantId,
            organization_id: { in: orgs },
            id: { in: involved },
          },
          select: {
            id: true,
            organization_id: true,
            current_status: true,
            withdrawal_date: true,
            deleted_at: true,
          },
          orderBy: { id: 'asc' },
          take: PAYER_ITEMS_MAX,
        }),
  ]);

  const view = evaluatePayerObligationItems({
    tenantOrganizationIds: orgs,
    parties: q.parties,
    relationships: all,
    invoices: page,
    enrolments: enrolments,
    requestedInvoiceIds: requested,
    at,
  });
  return more ? { ...view, more } : view;
}

/* ------------------------------------------------------------------ */
/* FR-024 sponsorship proof projection                                 */
/* ------------------------------------------------------------------ */

/**
 * The ONLY fields a sponsorship proof exposes. No grade, attendance,
 * consent basis, custody restriction (family circumstances) or obligation
 * field is ever part of it.
 */
export const SPONSORSHIP_PROOF_FIELDS = [
  'relationship_id',
  'learner_id',
  'organization_id',
  'purpose',
  'state',
  'effective_from',
  'effective_to',
  'proof_ref',
] as const;

export interface SponsorshipProofProjection {
  relationship_id: string;
  learner_id: string;
  organization_id: string;
  purpose: 'sponsor';
  state: RelationshipState;
  effective_from: Date;
  effective_to: Date | null;
  proof_ref: string;
}

/**
 * Project one relationship row to the sponsorship proof. Returns null for any
 * non-sponsor or non-live row, so a payer or guardian row can never be shown
 * as a sponsorship proof and an ended sponsorship proves nothing now.
 */
export function projectSponsorshipProof(
  row: {
    id: string;
    learner_id: string;
    organization_id: string;
    party_type: string;
    party_id: string;
    purpose: string;
    state: string;
    effective_from: Date;
    effective_to: Date | null;
    proof_ref: string;
  },
  at: Date,
): SponsorshipProofProjection | null {
  if (row.purpose !== 'sponsor') return null;
  const live = isRelationshipLive(
    {
      learner_id: row.learner_id,
      party_type: row.party_type as RelationshipPartyType,
      party_id: row.party_id,
      purpose: 'sponsor',
      state: row.state as RelationshipState,
      effective_from: row.effective_from,
      effective_to: row.effective_to,
    },
    at,
  );
  if (!live) return null;
  return {
    relationship_id: row.id,
    learner_id: row.learner_id,
    organization_id: row.organization_id,
    purpose: 'sponsor',
    state: row.state as RelationshipState,
    effective_from: row.effective_from,
    effective_to: row.effective_to,
    proof_ref: row.proof_ref,
  };
}
