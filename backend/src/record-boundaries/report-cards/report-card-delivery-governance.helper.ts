import { HttpException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { scopeCoversOrganization } from '../../common/organization-scope.helper';
import { recordNotFound } from '../record-boundary-common.helper';

export const REPORT_CARD_DELIVERY_FAMILY = 'report_card_delivery';
export const REPORT_CARD_DELIVERY_APPROVERS = Symbol(
  'REPORT_CARD_DELIVERY_APPROVERS',
);

/** A6: no operation is admitted until the shared catalogue owner supplies its binding. */
export function isReportCardDeliveryLifecycleAdmitted(): boolean {
  return false;
}

/** A2: the shared grant issuer owns the real binding; roles never imply approval. */
export interface ReportCardDeliveryApprovers {
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: string,
    personId: string,
  ): Promise<boolean>;
}

export const REFUSE_REPORT_CARD_DELIVERY_APPROVERS: ReportCardDeliveryApprovers =
  {
    isNamedApprover: () => Promise.resolve(false),
  };

export interface DeliveryActor {
  tenantId: string;
  organizationId: string;
  personId: string;
  scope: ActorOrganizationScope;
}

export interface DeliveryEvidence {
  reason: string;
  evidence: string;
  provenance: string;
  subjectId: string;
}

export function deliveryRefusal(
  code: string,
  message: string,
  status = 409,
): never {
  throw new HttpException({ code, message }, status);
}

export async function authorizeDeliveryDecision(
  actor: DeliveryActor,
  evidence: DeliveryEvidence,
  approvers: ReportCardDeliveryApprovers,
): Promise<void> {
  if (
    !actor.tenantId ||
    !actor.organizationId ||
    !actor.personId ||
    !scopeCoversOrganization(actor.scope, actor.organizationId)
  )
    throw recordNotFound();
  if (
    !evidence.reason.trim() ||
    !evidence.evidence.trim() ||
    !evidence.provenance.trim()
  ) {
    deliveryRefusal(
      'REPORT_CARD.DELIVERY.EVIDENCE_REQUIRED',
      'Record a reason, evidence and its provenance.',
      422,
    );
  }
  if (!evidence.subjectId || actor.personId === evidence.subjectId) {
    deliveryRefusal(
      'REPORT_CARD.DELIVERY.SELF_APPROVAL',
      'Nobody approves their own work.',
      403,
    );
  }
  if (
    !(await approvers.isNamedApprover(
      actor.organizationId,
      REPORT_CARD_DELIVERY_FAMILY,
      actor.personId,
    ))
  ) {
    deliveryRefusal(
      'REPORT_CARD.DELIVERY.APPROVER_REQUIRED',
      'Not available: invite and name an approver for this institution.',
      403,
    );
  }
}

/** For work that needs no approval (drafts and lists): identity and school scope. */
export function assertDeliveryScope(actor: DeliveryActor): void {
  if (
    !actor.tenantId ||
    !actor.organizationId ||
    !actor.personId ||
    !scopeCoversOrganization(actor.scope, actor.organizationId)
  )
    throw recordNotFound();
}

export function deliveryScope(actor: DeliveryActor) {
  return { tenant_id: actor.tenantId, organization_id: actor.organizationId };
}

export type DeliveryPolicyInput = DeliveryEvidence & {
  intentId: string;
  baseVersion: number;
  channels: string[];
  recipientRelationships: string[];
  effectiveFrom: Date;
  effectiveTo: Date | null;
};

export type DeliveryObservationInput = DeliveryEvidence & {
  intentId: string;
  issueId: string;
  recipientGuardianId: string;
  channel: string;
  state: 'PENDING' | 'FAILED';
  failureCode: string | null;
  supersedesId: string | null;
};

export type DeliveryPolicyRow =
  Prisma.report_card_delivery_policy_versionsGetPayload<object>;

export function validateDeliveryPolicy(
  input: DeliveryPolicyInput,
  now: Date,
): void {
  if (
    !Number.isInteger(input.baseVersion) ||
    input.baseVersion < 0 ||
    input.channels.length === 0 ||
    new Set(input.channels).size !== input.channels.length ||
    input.channels.some((channel) => !/^[a-z][a-z0-9_]{0,39}$/.test(channel)) ||
    input.recipientRelationships.length === 0 ||
    new Set(input.recipientRelationships).size !==
      input.recipientRelationships.length ||
    input.recipientRelationships.some(
      (value) => !value.trim() || value.length > 50,
    ) ||
    !Number.isFinite(input.effectiveFrom.getTime()) ||
    input.effectiveFrom < now ||
    (input.effectiveTo !== null &&
      (!Number.isFinite(input.effectiveTo.getTime()) ||
        input.effectiveTo <= input.effectiveFrom))
  ) {
    deliveryRefusal(
      'REPORT_CARD.DELIVERY.POLICY_INVALID',
      'Supply channels and a valid future effective window; no defaults are provided.',
      422,
    );
  }
}

/** The existing table distinguishes pending (unknown) from a recorded channel failure. */
export function validateDeliveryObservation(
  input: DeliveryObservationInput,
): void {
  if (!['PENDING', 'FAILED'].includes(input.state)) {
    deliveryRefusal(
      'REPORT_CARD.DELIVERY.CONFIRMATION_NOT_AVAILABLE',
      'Provider-confirmed delivery is not available through manual observation.',
      422,
    );
  }
  if (
    !/^[a-z][a-z0-9_]{0,39}$/.test(input.channel) ||
    (input.state === 'FAILED'
      ? !input.failureCode || !/^[A-Z0-9_.]{1,80}$/.test(input.failureCode)
      : input.failureCode !== null)
  ) {
    deliveryRefusal(
      'REPORT_CARD.DELIVERY.OBSERVATION_INVALID',
      'A failed channel needs a failure code; pending is not a confirmed outcome.',
      422,
    );
  }
}
