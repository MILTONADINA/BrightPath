import { Injectable, Optional } from '@nestjs/common';
import type { Request } from 'express';
import type { TenancyLifecycleCapability } from '../../common/capabilities/tenancy-lifecycle.capabilities';
import type { CohortProfileCapability } from '../../common/capabilities/cohort-profiles.capabilities';
import type { TenancyLifecycleGrantPort } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import type { CohortProfilesCapabilityGrantPort } from '../../cohort-profiles/cohort-profiles-capability.port';
import type { AcademicPublicationOperation } from '../../common/capabilities/academic-publication.capabilities';
import type { FinanceCollectionCapabilityId } from '../../common/capabilities/finance-collection.capabilities';
import type {
  ListAOperationId,
  ApprovalCapability,
  RoleCapability,
} from './first-school-role.catalogue';
import { operatorReleaseDecision } from './operator-release-decision.helper';
import { AuthoritySourceResolver } from './authority-source.resolver';
import { RoleGrantResolver, type RoleGrantClient } from './role-grant.resolver';

/**
 * Grant sources of modules whose operations are in FIRST_SCHOOL_PORTAL_V1
 * list A, rebound from their DenyAll* default to the role-grant resolver.
 * Each module capability maps to the list A operation id(s) that admit it;
 * a capability missing from these closed maps stays denied. Every other
 * DenyAll* source in the backend stays bound (role-grant-rebinding spec).
 */
export const TENANCY_LIFECYCLE_LIST_A: Readonly<
  Partial<Record<TenancyLifecycleCapability, ListAOperationId>>
> = Object.freeze({
  'tenant.restrict': 'BP-TENANT-RESTRICT-001',
  'tenant.restrict.lift': 'BP-TENANT-RESTRICT-001',
  'saas.activate': 'BP-SAAS-ACTIVATE-001',
});

export const COHORT_PROFILES_LIST_A: Readonly<
  Partial<Record<CohortProfileCapability, ListAOperationId>>
> = Object.freeze({
  'ops.signal.read': 'BP-OPS-SIGNAL-001',
});

/**
 * Grades (feature 01 academic publication): list A rows 30-35. The review
 * queue is the approval worklist, so it needs the approve capability.
 * Moderation, appeals and bulk drafts are not in list A and stay denied.
 *
 * The two staff read-backs are supporting reads of a write duty
 * (INV-AUTHZ-046): the published projection is admitted by a live grant of
 * BP-GRADE-PUBLISH-001, and a learner's version history by a live grant of
 * approve, correct OR withdraw — the duties that produce the versions it
 * returns. A draft grant (BP-GRADE-DRAFT-001) alone admits neither.
 */
export const ACADEMIC_PUBLICATION_LIST_A: Readonly<
  Partial<
    Record<
      AcademicPublicationOperation,
      ListAOperationId | readonly ListAOperationId[]
    >
  >
> = Object.freeze({
  'academic-publication.grade.draft.save': 'BP-GRADE-DRAFT-001',
  // INV-AUTHZ-046: the draft operation's supporting read (roster + latest versions).
  'academic-publication.grade.draft.cohort.read': 'BP-GRADE-DRAFT-001',
  // FR-023: the drafter's own input choices (the assessments they teach).
  'academic-publication.grade.draft.assessments.read': 'BP-GRADE-DRAFT-001',
  'academic-publication.grade.submit': 'BP-GRADE-SUBMIT-001',
  'academic-publication.grade.decide': 'BP-GRADE-APPROVE-001',
  'academic-publication.grade.review-queue.read': 'BP-GRADE-APPROVE-001',
  'academic-publication.grade.publish': 'BP-GRADE-PUBLISH-001',
  // FR-023: the publisher picks the approved version it is about to publish.
  'academic-publication.grade.awaiting-publication.read':
    'BP-GRADE-PUBLISH-001',
  // INV-AUTHZ-046: the publisher reads back the projection it published.
  'academic-publication.grade.published.read': 'BP-GRADE-PUBLISH-001',
  'academic-publication.grade.correct': 'BP-GRADE-CORRECT-001',
  'academic-publication.grade.withdraw': 'BP-GRADE-WITHDRAW-001',
  // INV-AUTHZ-046: every duty that appends a version reads that history back.
  'academic-publication.grade.history.read': [
    'BP-GRADE-APPROVE-001',
    'BP-GRADE-CORRECT-001',
    'BP-GRADE-WITHDRAW-001',
  ] as const,
});

/**
 * The list A capabilities that admit one academic-publication operation; any
 * one live grant of them is enough. An unmapped operation answers [].
 */
export function academicPublicationListACapabilities(
  operation: AcademicPublicationOperation,
): readonly ListAOperationId[] {
  const bound = ACADEMIC_PUBLICATION_LIST_A[operation];
  if (!bound) return [];
  return typeof bound === 'string' ? [bound] : bound;
}

/**
 * INV-AUTHZ-046: the assessment LIST (GET /assessments) is the input reference
 * of the publication duties — the administrator picks the assessment whose
 * publication they manage, from the approval worklist through publish, correct
 * and withdraw. A live grant of any ONE of those duties admits the list, in the
 * schools of that grant and no other. The set is derived from the closed
 * operation map above, never written out again.
 */
export const ASSESSMENT_LIST_READ_CAPABILITIES: readonly ListAOperationId[] =
  Object.freeze([
    ...new Set([
      ...academicPublicationListACapabilities(
        'academic-publication.grade.review-queue.read',
      ),
      ...academicPublicationListACapabilities(
        'academic-publication.grade.published.read',
      ),
      ...academicPublicationListACapabilities(
        'academic-publication.grade.history.read',
      ),
    ]),
  ]);

/**
 * Finance collection (feature 19): list A rows 36, 37, 39 and 42, plus the two
 * rows the owner added to the operation set: BP-FEE-POLICY-PUBLISH-001
 * (LB-06-F06) and BP-PAYMENT-REVERSAL-001 (LB-06-F04). Waivers, disputes,
 * credits, provider, refund and due-policy capabilities are not in list A and
 * stay denied.
 *
 * `finance.fee.draft` is the draft-edit authority of BOTH fee rows: its entry
 * names BP-FEE-ITEM-001, and the fee-policy draft route is separately row-gated
 * by BP-FEE-POLICY-DRAFT-001 (FeePolicyDraftAuthority). The owner gives both
 * to the finance preparer (LB-06-F06).
 */
export const FINANCE_COLLECTION_LIST_A: Readonly<
  Partial<Record<FinanceCollectionCapabilityId, ListAOperationId>>
> = Object.freeze({
  'finance.fee.draft': 'BP-FEE-ITEM-001',
  'finance.fee.publish': 'BP-FEE-POLICY-PUBLISH-001',
  'finance.invoice.issue': 'BP-INVOICE-ISSUE-001',
  'finance.settlement.allocate': 'BP-PAYMENT-ALLOCATE-001',
  'finance.reversal.record': 'BP-PAYMENT-REVERSAL-001',
  'finance.adjustment.read': 'BP-FIN-VIEW-001',
});

/**
 * The APPROVE duty of a finance-collection transition whose closed capability
 * also admits the request (features/feature-19 "Capabilities": one
 * `finance.reversal.record` for the whole reversal lifecycle). It resolves to
 * the APPROVE capability of the same list A row, so the decision route cannot
 * be reached with the record authority alone: LB-06-F04 approves a reversal by
 * "a finance approver who is not the preparer".
 */
export const FINANCE_COLLECTION_APPROVAL_LIST_A: Readonly<
  Partial<Record<FinanceCollectionCapabilityId, ApprovalCapability>>
> = Object.freeze({
  'finance.reversal.record': 'BP-PAYMENT-REVERSAL-001:APPROVE',
});

/**
 * Finance adjustments (feature 18) operations -> the capabilities that admit
 * them (any one). Preparing and approving a correction are separate
 * capabilities held by different roles (LB-07); the same-actor refusal of
 * the transition itself stays in finance-corrections.service.ts.
 */
export const FINANCE_ADJUSTMENTS_LIST_A: Readonly<
  Record<string, readonly RoleCapability[]>
> = Object.freeze({
  'finance.settlement.record_manual': ['BP-FIN-MANUAL-SETTLEMENT-001'],
  'finance.settlement.get': ['BP-FIN-VIEW-001'],
  'finance.correction.prepare': ['BP-FIN-CORRECTION-001'],
  'finance.correction.approve': ['BP-FIN-CORRECTION-001:APPROVE'],
  'finance.correction.list': [
    'BP-FIN-CORRECTION-001',
    'BP-FIN-CORRECTION-001:APPROVE',
  ],
  'finance.correction.get': [
    'BP-FIN-CORRECTION-001',
    'BP-FIN-CORRECTION-001:APPROVE',
  ],
  'finance.report.view': ['BP-FIN-VIEW-001'],
});

/**
 * Tenancy lifecycle: list A rows 2 and 3 are platform-operator operations.
 * Every other capability is answered by the feature 30 authority source
 * (FR-088), which refuses what its closed map does not name.
 */
@Injectable()
export class RoleGrantTenancyLifecycleGrants implements TenancyLifecycleGrantPort {
  constructor(
    private readonly resolver: RoleGrantResolver,
    @Optional() private readonly sources?: AuthoritySourceResolver,
  ) {}

  isGranted(
    actorUserId: string,
    capability: TenancyLifecycleCapability,
    acting?: {
      request?: Request;
      tenantId?: string;
      records?: boolean;
      tx?: RoleGrantClient;
    },
  ): Promise<boolean> {
    const operation = TENANCY_LIFECYCLE_LIST_A[capability];
    if (operation) return this.resolver.holdsOnPlatform(actorUserId, operation);
    if (!this.sources) return Promise.resolve(false);
    if (
      [
        'saas.catalog.manage',
        'saas.catalog.approve',
        'saas.trial.start',
        'saas.suspend',
      ].includes(capability)
    ) {
      return this.sources
        .decide({
          personId: actorUserId,
          capability,
          records: acting?.records,
          tx: acting?.tx,
        })
        .then(operatorReleaseDecision);
    }
    return this.sources.holdsForCaller(actorUserId, capability, acting);
  }
}

/** Cohort profiles: list A row 46 (operational signals) is control-plane. */
@Injectable()
export class RoleGrantCohortProfilesGrants implements CohortProfilesCapabilityGrantPort {
  constructor(
    private readonly resolver: RoleGrantResolver,
    @Optional() private readonly sources?: AuthoritySourceResolver,
  ) {}

  platformGranted(
    actorUserId: string,
    capability: CohortProfileCapability,
    drafterId?: string,
    tx?: RoleGrantClient,
  ): Promise<boolean> {
    const operation = COHORT_PROFILES_LIST_A[capability];
    if (operation) return this.resolver.holdsOnPlatform(actorUserId, operation);
    if (!this.sources) return Promise.resolve(false);
    if (capability.startsWith('release.')) {
      return this.sources
        .decide({
          personId: actorUserId,
          capability,
          drafterId,
          tx,
          records: !tx,
        })
        .then(operatorReleaseDecision);
    }
    return this.sources.holdsForCaller(actorUserId, capability, { drafterId });
  }

  /** The tenant is the caller's verified tenant; no list A capability here. */
  async tenantGranted(
    tenantId: string,
    actorUserId: string,
    capability: CohortProfileCapability,
  ): Promise<boolean> {
    if (!this.sources) return false;
    const decision = await this.sources.decide({
      capability,
      personId: actorUserId,
      tenantId,
    });
    return decision.granted;
  }
}
