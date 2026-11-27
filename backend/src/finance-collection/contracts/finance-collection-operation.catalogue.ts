/**
 * FR-003 (BP-GLOBAL-AC-004): the closed catalogue of every effectful
 * feature-19 mutation and its durable idempotency contract.
 *
 * Each entry binds one route to one `catalogue_operation_id`, its effect
 * cardinality (`NONE`, `ZERO_OR_ONE` or a finite effect graph) and the inputs
 * the effect is bound to: the intent source, the actor and scope sources, the
 * resource and the semantic digest. A retry under the same intent reproduces
 * the same server-issued effect; the same intent with a different digest is
 * refused with `IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST`; an unknown
 * outcome is always reported as indeterminate, never success.
 *
 * Deny by default: a mutation route that is not in this catalogue is refused
 * by FinanceCollectionOperationContractGuard before any domain read, and the
 * FR-003 spec fails when a controller exposes a mutation route missing here.
 * Adding an entry is a contract change; it never grants a capability.
 */

export type FinanceMutationMethod = 'POST' | 'PATCH' | 'PUT' | 'DELETE';

/** One node of a finite effect graph: at most one effect per `per` key. */
export interface FinanceEffectNode {
  readonly effect: string;
  /** The key the zero-or-one bound is taken over. */
  readonly per: string;
  /** Why the graph is finite (the closed set `per` ranges over). */
  readonly bound: string;
}

export type FinanceEffectCardinality =
  | { readonly kind: 'NONE'; readonly reason: string }
  | { readonly kind: 'ZERO_OR_ONE'; readonly effect: string }
  | {
      readonly kind: 'EFFECT_GRAPH';
      readonly nodes: readonly FinanceEffectNode[];
    };

/** Where the intent the effect is keyed by comes from. */
export type FinanceIntentSource =
  /** Body `intent_id` plus the `Idempotency-Key` header (cross-spec item 4). */
  | 'BODY_INTENT_ID'
  /** The authenticated provider event id; there is no user session. */
  | 'PROVIDER_EVENT_ID';

export type FinanceActorSource =
  /** The verified session principal (`req.user.sub`), never a body field. */
  | 'PRINCIPAL'
  /** No user actor: provider-authenticated evidence intake. */
  | 'NONE_PROVIDER_AUTHENTICATED';

export type FinanceScopeSource =
  /** Tenant from the principal; schools where the capability is held. */
  | 'PRINCIPAL_CAPABILITY_SCHOOLS'
  /** Tenant and school routed from the admitted provider operation/account. */
  | 'PROVIDER_ADMISSION';

export interface FinanceOperationBinding {
  readonly intent: FinanceIntentSource;
  readonly idempotencyHeader: 'REQUIRED' | 'NOT_APPLICABLE';
  readonly actor: FinanceActorSource;
  readonly scope: FinanceScopeSource;
  /** The resource the effect is bound to and where its id comes from. */
  readonly resource: string;
  /** What the semantic digest covers. */
  readonly digest: string;
}

export interface FinanceOperationContract {
  readonly catalogueOperationId: string;
  readonly requirementId: string;
  readonly method: FinanceMutationMethod;
  /** Route path relative to the /api/v1 prefix, Nest `:param` syntax. */
  readonly path: string;
  readonly cardinality: FinanceEffectCardinality;
  readonly binding: FinanceOperationBinding;
  /** Unknown outcomes are never success (FR-003). */
  readonly unknownOutcome: 'INDETERMINATE';
  /**
   * `IMPLEMENTED`: the route exists and its service computes the digest
   * under `catalogueOperationId`. `SPECIFIED`: named by the spec API table;
   * no handler yet, so no request can reach it.
   */
  readonly status: 'IMPLEMENTED' | 'SPECIFIED';
}

const SESSION_BINDING = {
  intent: 'BODY_INTENT_ID',
  idempotencyHeader: 'REQUIRED',
  actor: 'PRINCIPAL',
  scope: 'PRINCIPAL_CAPABILITY_SCHOOLS',
} as const;

const BODY_DIGEST =
  'sha256 of the catalogue operation id and every validated body field except intent_id';

function zeroOrOne(effect: string): FinanceEffectCardinality {
  return { kind: 'ZERO_OR_ONE', effect };
}

function op(
  catalogueOperationId: string,
  requirementId: string,
  method: FinanceMutationMethod,
  path: string,
  cardinality: FinanceEffectCardinality,
  resource: string,
  status: FinanceOperationContract['status'],
  digest: string = BODY_DIGEST,
): FinanceOperationContract {
  return Object.freeze({
    catalogueOperationId,
    requirementId,
    method,
    path,
    cardinality,
    binding: Object.freeze({ ...SESSION_BINDING, resource, digest }),
    unknownOutcome: 'INDETERMINATE',
    status,
  });
}

/** US-19.7 provider callbacks (FR-023): no session; replay-safe by provider event id. */
const CALLBACK_CONTRACT: FinanceOperationContract =
  Object.freeze<FinanceOperationContract>({
    catalogueOperationId: 'finance.provider.callback',
    requirementId: 'BP-PAYMENT-CALLBACK-001',
    method: 'POST',
    path: '/payments/providers/:operationId/callbacks',
    cardinality: {
      kind: 'EFFECT_GRAPH',
      nodes: [
        {
          effect: 'one accepted evidence record',
          per: 'provider account and provider event id',
          bound: 'one per authenticated provider event',
        },
        {
          effect: 'one settlement of the original reserved intent',
          per: 'effect_id',
          bound: 'one per reservation',
        },
      ],
    },
    binding: Object.freeze({
      intent: 'PROVIDER_EVENT_ID',
      idempotencyHeader: 'NOT_APPLICABLE',
      actor: 'NONE_PROVIDER_AUTHENTICATED',
      scope: 'PROVIDER_ADMISSION',
      resource:
        'admitted provider operation (path id) and its merchant account',
      digest: 'sha256 of the exact signed callback bytes',
    }),
    unknownOutcome: 'INDETERMINATE',
    status: 'IMPLEMENTED',
  });

export const FINANCE_COLLECTION_OPERATION_CATALOGUE: readonly FinanceOperationContract[] =
  Object.freeze([
    // US-19.1 fee items (FR-014)
    op(
      'finance.fee_item.create',
      'BP-FEE-ITEM-001',
      'POST',
      '/finance/fee-items',
      zeroOrOne('one fee item version'),
      'school and academic period (body ids, re-checked in scope)',
      'IMPLEMENTED',
    ),
    op(
      'finance.fee_item.supersede',
      'BP-FEE-ITEM-001',
      'POST',
      '/finance/fee-items/:id/supersede',
      zeroOrOne(
        'one superseding fee item version (compare-and-set on expected_version)',
      ),
      'fee item (path id)',
      'IMPLEMENTED',
    ),
    // US-19.1 / US-19.2 fee-policy drafts and publication (FR-015, FR-016)
    op(
      'finance.fee_policy_draft.create',
      'BP-FEE-POLICY-DRAFT-001',
      'POST',
      '/finance/fee-policy-drafts',
      zeroOrOne('one draft at version 1'),
      'school (server scope)',
      'SPECIFIED',
    ),
    op(
      'finance.fee_policy_draft.revise',
      'BP-FEE-POLICY-DRAFT-001',
      'PATCH',
      '/finance/fee-policy-drafts/:id',
      zeroOrOne('one new draft version (compare-and-set on expected_version)'),
      'draft (path id)',
      'SPECIFIED',
    ),
    op(
      'finance.fee_policy.publish',
      'BP-FEE-POLICY-PUBLISH-001',
      'POST',
      '/finance/fee-policy-drafts/:id/publish',
      zeroOrOne(
        'one frozen policy version; a concurrent publish returns the frozen version',
      ),
      'draft (path id)',
      'SPECIFIED',
    ),
    // US-19.3 obligation cohorts (FR-019)
    op(
      'finance.obligation.batch.create',
      'BP-INVOICE-ISSUE-001',
      'POST',
      '/finance/obligation-batches',
      {
        kind: 'EFFECT_GRAPH',
        nodes: [
          {
            effect: 'one batch with its frozen cohort and fee version',
            per: 'intent_id',
            bound: 'one per intent',
          },
          {
            effect: 'one obligation (invoice) or one recorded refusal',
            per: 'frozen cohort member',
            bound: 'the cohort captured at batch start',
          },
        ],
      },
      'published fee version (body id)',
      'IMPLEMENTED',
    ),
    op(
      'finance.obligation.batch.resume',
      'BP-INVOICE-ISSUE-001',
      'POST',
      '/finance/obligation-batches/:id/resume',
      {
        kind: 'EFFECT_GRAPH',
        nodes: [
          {
            effect:
              'the remaining obligations of the original batch graph only',
            per: 'frozen cohort member',
            bound: 'members of the original batch without an outcome',
          },
        ],
      },
      'batch (path id)',
      'IMPLEMENTED',
      'the original batch digest; resume adds no new batch effect',
    ),
    // US-19.4 allocation (FR-022)
    op(
      'finance.settlement.allocate',
      'BP-PAYMENT-ALLOCATE-001',
      'POST',
      '/finance/settlements/:id/allocations',
      zeroOrOne('one allocation set under an atomic headroom compare'),
      'settlement (path id)',
      'IMPLEMENTED',
    ),
    // US-19.5 credits and waivers (FR-018, FR-020)
    op(
      'finance.credit.request',
      'BP-INVOICE-CREDIT-001',
      'POST',
      '/finance/credits',
      zeroOrOne('one requested credit'),
      'obligation (body id)',
      'IMPLEMENTED',
    ),
    op(
      'finance.credit.decide',
      'BP-INVOICE-CREDIT-001',
      'POST',
      '/finance/credits/:id/decision',
      zeroOrOne('one decision on the credit (distinct actor)'),
      'credit (path id)',
      'IMPLEMENTED',
    ),
    op(
      'finance.waiver.request',
      'BP-INVOICE-WAIVER-001',
      'POST',
      '/finance/waivers',
      zeroOrOne('one requested waiver'),
      'obligation (body id)',
      'IMPLEMENTED',
    ),
    op(
      'finance.waiver.decide',
      'BP-INVOICE-WAIVER-001',
      'POST',
      '/finance/waivers/:id/decision',
      zeroOrOne('one decision on the waiver (distinct actor)'),
      'waiver (path id)',
      'IMPLEMENTED',
    ),
    // US-19.6 provider initiation (FR-025)
    op(
      'finance.provider.initiate',
      'BP-PAYMENT-INITIATE-001',
      'POST',
      '/payments/intents',
      {
        kind: 'EFFECT_GRAPH',
        nodes: [
          {
            effect:
              'one reservation of obligation headroom with one server effect_id',
            per: 'intent_id',
            bound: 'one per intent',
          },
          {
            effect: 'one provider charge request',
            per: 'effect_id',
            bound: 'one per reservation; a lost response stays indeterminate',
          },
        ],
      },
      'obligation (body id) against one admitted provider operation/account',
      'IMPLEMENTED',
    ),
    // US-19.8 reconciliation (FR-026): reads authoritative status, never starts a charge
    op(
      'finance.provider.reconcile',
      'BP-PAYMENT-RECONCILE-001',
      'POST',
      '/payments/intents/:id/reconcile',
      zeroOrOne(
        'one state transition of the existing intent from authoritative status',
      ),
      'provider intent (path id)',
      'IMPLEMENTED',
    ),
    // US-19.9 reversals and disputes (FR-024, FR-028)
    op(
      'finance.reversal.record',
      'BP-PAYMENT-REVERSAL-001',
      'POST',
      '/finance/reversals',
      zeroOrOne('one requested reversal'),
      'settlement (body id)',
      'IMPLEMENTED',
    ),
    op(
      'finance.reversal.decide',
      'BP-PAYMENT-REVERSAL-001',
      'POST',
      '/finance/reversals/:id/decision',
      zeroOrOne('one decision on the reversal (distinct actor)'),
      'reversal (path id)',
      'IMPLEMENTED',
    ),
    op(
      'finance.dispute.open',
      'BP-PAYMENT-DISPUTE-001',
      'POST',
      '/finance/disputes',
      zeroOrOne('one open dispute'),
      'payment (body id)',
      'IMPLEMENTED',
    ),
    op(
      'finance.dispute.resolve',
      'BP-PAYMENT-DISPUTE-001',
      'POST',
      '/finance/disputes/:id/resolution',
      zeroOrOne('one resolution of the dispute'),
      'dispute (path id)',
      'IMPLEMENTED',
    ),
    op(
      'finance.refund.request',
      'BP-PAYMENT-REFUND-001',
      'POST',
      '/finance/refunds',
      zeroOrOne('one requested refund under a headroom compare-and-set'),
      'settlement (body id)',
      'SPECIFIED',
    ),
    // US-19.10 due policy (FR-017)
    op(
      'finance.due_policy.record',
      'BP-FINANCE-DUE-POLICY-001',
      'POST',
      '/finance/due-policies',
      zeroOrOne('one due-policy version (compare-and-set)'),
      'school (body id, re-checked in scope)',
      'IMPLEMENTED',
    ),
    CALLBACK_CONTRACT,
  ]);

/** Normalises a route path: one leading slash, no trailing or doubled slash. */
export function normaliseRoutePath(...segments: string[]): string {
  const joined = segments
    .filter((s) => typeof s === 'string' && s.length > 0)
    .join('/')
    .replace(/\/+/g, '/')
    .replace(/\/$/, '');
  return joined.startsWith('/') ? joined || '/' : `/${joined}`;
}

export function financeRouteKey(method: string, path: string): string {
  return `${method.toUpperCase()} ${normaliseRoutePath(path)}`;
}

const BY_ROUTE: ReadonlyMap<string, FinanceOperationContract> = new Map(
  FINANCE_COLLECTION_OPERATION_CATALOGUE.map((c) => [
    financeRouteKey(c.method, c.path),
    c,
  ]),
);

const BY_ID: ReadonlyMap<string, FinanceOperationContract> = new Map(
  FINANCE_COLLECTION_OPERATION_CATALOGUE.map((c) => [
    c.catalogueOperationId,
    c,
  ]),
);

export const FINANCE_MUTATION_METHODS: readonly string[] = [
  'POST',
  'PATCH',
  'PUT',
  'DELETE',
];

export function isFinanceMutationMethod(method: string): boolean {
  return FINANCE_MUTATION_METHODS.includes(method.toUpperCase());
}

/** The declared contract of one route, or null (which means: deny). */
export function findFinanceOperationContract(
  method: string,
  path: string,
): FinanceOperationContract | null {
  return BY_ROUTE.get(financeRouteKey(method, path)) ?? null;
}

/** The contract for one catalogue id; an unknown id is a programming error. */
export function requireFinanceOperationContract(
  catalogueOperationId: string,
): FinanceOperationContract {
  const found = BY_ID.get(catalogueOperationId);
  if (!found) {
    throw new Error(
      `Undeclared feature-19 catalogue operation: ${catalogueOperationId}`,
    );
  }
  return found;
}
