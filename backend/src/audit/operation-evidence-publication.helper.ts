import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Prisma } from '@prisma/client';
import {
  requireSomeoneNamed,
  type NamedApproverDirectory,
} from '../security-ops/security-governed-lifecycle.helper';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import {
  CHAIN_LINK_KINDS,
  EVIDENCE_KINDS,
  type ArtifactBinding,
  type ChainLinkKind,
  type EvidenceKind,
} from './api-provider-observability.helper';

export const OPERATION_EVIDENCE_COLLECTORS = 'OPERATION_EVIDENCE_COLLECTORS';

export const requireSomeCollector = (
  collectors: NamedApproverDirectory,
  schoolId: string,
  personId: string,
  tx?: Prisma.TransactionClient,
) =>
  requireSomeoneNamed(
    collectors,
    schoolId,
    'operation_evidence_collection',
    'OPERATION_EVIDENCE_COLLECTOR_NOT_NAMED',
    personId,
    tx,
  );

/** A validated publication seals the legacy link's effect-defining fields.
 * No legacy table/row is rewritten: later tampering fails closed on read.
 */
export function evidenceLinkDigest(link: {
  id: string;
  operation_id: string;
  link_kind: string;
  evidence_kind: string | null;
  declared_evidence_kinds: readonly string[];
  reference: string;
  artifact_digest: string | null;
}): string {
  return idempotencyFingerprint('operation-evidence-link-v1', {
    id: link.id,
    operation_id: link.operation_id,
    link_kind: link.link_kind,
    evidence_kind: link.evidence_kind,
    declared_evidence_kinds: link.declared_evidence_kinds,
    reference: link.reference,
    artifact_digest: link.artifact_digest,
  });
}
export interface EvidenceCollectorActor {
  tenantId: string;
  schoolId: string;
  userId: string;
}
export interface OperationEvidencePublication {
  id: string;
  operationId: string;
  linkKind: ChainLinkKind;
  evidenceKind: EvidenceKind | null;
  declaredEvidenceKinds: EvidenceKind[];
  reference: string;
  artifactDigest: string;
  producerId: string;
  supersedesId: string | null;
  reasonReference: string;
  provenanceReference: string;
  effectiveFrom: string;
  effectiveTo: string;
}
/** Server-owned pipeline bridge, NOT a caller's success flag or role map.
 * Who may collect is the school-named grant; a writer passes its transaction.
 * Validation must inspect the retained result for the exact artifact/reference.
 */
export interface OperationEvidenceCollectors extends NamedApproverDirectory {
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: 'operation_evidence_collection',
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
  currentBinding(): ArtifactBinding | null;
  validateEvidence(
    tx: Prisma.TransactionClient,
    actor: EvidenceCollectorActor,
    command: OperationEvidencePublication,
  ): Promise<'passed' | 'failed' | 'invalid'>;
}
export const opaqueEvidenceReference = (value: string) =>
  /^[a-zA-Z][a-zA-Z0-9_.:-]{0,159}$/.test(value);
export function evidencePublicationUnavailable(): never {
  throw new ServiceUnavailableException({
    code: 'OPERATION_EVIDENCE_PUBLICATION_NOT_AVAILABLE',
    available: false,
  });
}
export function validateEvidencePublication(
  command: OperationEvidencePublication,
  now: Date,
): void {
  if (
    !isUUID(command.id) ||
    !isUUID(command.producerId) ||
    (command.supersedesId !== null && !isUUID(command.supersedesId)) ||
    !/^[a-zA-Z][a-zA-Z0-9_.:-]{0,159}$/.test(command.operationId) ||
    !CHAIN_LINK_KINDS.includes(command.linkKind) ||
    (command.linkKind === 'evidence') !== (command.evidenceKind !== null) ||
    (command.evidenceKind !== null &&
      !EVIDENCE_KINDS.includes(command.evidenceKind)) ||
    !Array.isArray(command.declaredEvidenceKinds) ||
    command.declaredEvidenceKinds.some((k) => !EVIDENCE_KINDS.includes(k)) ||
    new Set(command.declaredEvidenceKinds).size !==
      command.declaredEvidenceKinds.length ||
    !opaqueEvidenceReference(command.reference) ||
    !opaqueEvidenceReference(command.reasonReference) ||
    !opaqueEvidenceReference(command.provenanceReference) ||
    !/^[0-9a-f]{64}$/.test(command.artifactDigest) ||
    !(Date.parse(command.effectiveFrom) <= now.getTime()) ||
    !(Date.parse(command.effectiveTo) > now.getTime())
  ) {
    throw new BadRequestException({ code: 'OPERATION_EVIDENCE_INVALID' });
  }
}

/** Unvalidated legacy links do not become passing results. Corrections and
 * failed/invalid/expired results never fall back to their superseded success.
 */
export function currentEvidencePublication(
  now: Date,
): Prisma.operation_evidence_publicationsWhereInput {
  return {
    result: 'passed',
    effective_from: { lte: now },
    effective_to: { gt: now },
    successor: { is: null },
  };
}
