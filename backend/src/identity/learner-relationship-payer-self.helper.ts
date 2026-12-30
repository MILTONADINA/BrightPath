import type { Prisma } from '@prisma/client';
import { operationDisabled } from './identity-requirement-gate';
import {
  identityRelationshipsEnabled,
  resolvePrincipalParties,
} from './learner-relationship-live-set.helper';
import { resolvePayerObligationItems } from './learner-relationship-payer-items.helper';
import { scopedOrganizationIds } from './learner-relationship-self-view.helper';
import type { RelationshipActorContext } from './learner-relationship-write.helper';
import type {
  IdentityPayerObligationPageDto,
  IdentityPayerObligationQueryDto,
} from './dto/identity-payer-obligations.dto';

/**
 * P3 build step 5 (matrix row P-02): the payer's own delegated obligations,
 * read without any guardian link (FR-021 / BP-PAYER-LINK-AC-001; feature 21
 * Gherkin "a payer who is not a guardian"; RBAC: a payer relationship implies
 * no guardian access and a guardian relationship delegates no obligation).
 *
 * The party set is derived from the verified principal (its principal id and
 * any guardian records bound to that user in the tenant, which matter only if
 * they themselves hold a payer relationship); no parent, guardian or student
 * id is accepted. Schools come from the RolesGuard scope re-read with a tenant
 * predicate. Authority is ONLY a live `payer` relationship of that principal
 * for (learner, school); resolvePayerObligationItems predicates tenant and
 * school on every query and re-checks each row in memory.
 *
 * List mode discloses nothing that is not delegated: an obligation refused as
 * `not_delegated` (for example the same learner's item at a sibling leaf,
 * R14) is dropped, not reported. Delegated items that cannot be presented
 * stay visible with their closed reason (BP-BLUEPRINT-0253-R02-AC-001).
 * Flag identity.relationships OFF: the operation is disabled.
 */

type PayerSelfReader = Pick<
  Prisma.TransactionClient,
  | 'learner_relationships'
  | 'guardians'
  | 'organizations'
  | 'invoices'
  | 'students'
>;

type Env = Readonly<Record<string, string | undefined>>;

export async function readPayerSelfObligations(
  reader: PayerSelfReader,
  ctx: RelationshipActorContext,
  query: IdentityPayerObligationQueryDto,
  env: Env = process.env,
  at: Date = new Date(),
): Promise<IdentityPayerObligationPageDto> {
  if (!identityRelationshipsEnabled(env)) throw operationDisabled();
  const empty = { items: [], refusals: [], next_cursor: null, complete: true };
  if (!ctx.tenantId || !ctx.actorUserId) return empty;
  const [parties, orgs] = await Promise.all([
    resolvePrincipalParties(reader, ctx.tenantId, ctx.actorUserId),
    scopedOrganizationIds(reader, ctx),
  ]);
  if (parties.length === 0 || orgs.length === 0) return empty;
  const view = await resolvePayerObligationItems(
    reader,
    {
      tenantId: ctx.tenantId,
      organizationIds: orgs,
      parties,
      cursor: query.cursor,
      at,
    },
    env,
  );
  if (!view) throw operationDisabled();
  // One verdict per obligation of the page; `more` is read from the probe row
  // past it, so a list of exactly 100 is complete.
  const verdictIds = [
    ...view.items.map((i) => i.invoice_id),
    ...view.refusals.map((r) => r.invoice_id),
  ].sort();
  const more = view.more === true;
  return {
    items: view.items.map((i) => ({
      invoice_id: i.invoice_id,
      invoice_number: i.invoice_number,
      learner_id: i.learner_id,
      organization_id: i.organization_id,
      currency: i.currency,
      total_amount: i.total_amount,
      amount_paid: i.amount_paid,
      balance: i.balance,
      due_date: i.due_date.toISOString(),
      status: i.status,
    })),
    refusals: view.refusals.filter((r) => r.reason !== 'not_delegated'),
    next_cursor: more ? (verdictIds[verdictIds.length - 1] ?? null) : null,
    complete: !more,
  };
}
