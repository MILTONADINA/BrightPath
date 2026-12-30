import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { LMS_AUDIENCE_RULE_VERSION } from './lms-content.helper';
import type { PublicationState } from './lms-content.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

interface MaterialAnchorRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  course_id: string | null;
  class_id: string | null;
  subject_id: string | null;
}

export interface PublicationRecordInput {
  material: MaterialAnchorRow;
  state: PublicationState;
  versionNo: number;
  baseVersionNo: number;
  actorId: string;
  authorityVersion: string;
  reason: string;
  intentId?: string;
}

/**
 * Append one immutable publication version AND its audit fact inside the caller's
 * transaction (BP-AUDIT-ATOMICITY-001): the state change, the version row and the
 * audit row commit together or not at all. The audience derivation (the anchor and
 * the audience rule version) is bound into the version; no free text of the
 * material is written to the audit row.
 */
export async function recordPublicationVersion(
  tx: Prisma.TransactionClient,
  input: PublicationRecordInput,
): Promise<void> {
  const { material } = input;
  await tx.lms_material_publication_versions.create({
    data: {
      tenant_id: material.tenant_id,
      organization_id: material.organization_id,
      material_id: material.id,
      version_no: input.versionNo,
      base_version_no: input.baseVersionNo,
      state: input.state,
      actor_id: input.actorId,
      actor_authority_version: input.authorityVersion,
      audience_rule_version: LMS_AUDIENCE_RULE_VERSION,
      audience_anchor: {
        course_id: material.course_id,
        class_id: material.class_id,
        subject_id: material.subject_id,
      },
      reason: input.reason,
      intent_id: input.intentId ?? randomUUID(),
    },
  });
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: material.tenant_id,
      user_id: input.actorId,
      action: `LMS_MATERIAL_${input.state.toUpperCase()}`,
      resource_type: 'LmsMaterial',
      resource_id: material.id,
      school_id: material.organization_id,
      changes: { state: input.state, version_no: input.versionNo },
      status: 'success',
    },
  });
}

/** True for a unique-constraint violation (an intent_id that was already used). */
export function isIntentReplay(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/** The same intent id bound to a different request is a coded conflict, never a replay. */
export function intentReusedWithDifferentRequest(): ConflictException {
  return new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'This intent is already bound to different request content.',
  });
}
