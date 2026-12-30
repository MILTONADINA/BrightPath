import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { FileLifecycleScope } from './file-lifecycle.types';
import {
  assertIssuanceTransition,
  IssuanceState,
  issuanceAgeSeconds,
  isIssuanceStuck,
} from './issued-document.types';

export type IssuanceClient = Pick<
  Prisma.TransactionClient,
  'issued_documents' | 'audit_logs'
>;
export type IssuedDocumentRow = Awaited<
  ReturnType<Prisma.TransactionClient['issued_documents']['findFirstOrThrow']>
>;
type Scope = Pick<
  FileLifecycleScope,
  'tenantId' | 'organizationId' | 'actorId'
>;

export function scopedDocumentWhere(
  scope: Scope,
  id: string,
): Prisma.issued_documentsWhereInput {
  return {
    id,
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
}

export async function findScopedDocument(
  client: Pick<IssuanceClient, 'issued_documents'>,
  scope: Scope,
  id: string,
): Promise<IssuedDocumentRow> {
  const row = await client.issued_documents.findFirst({
    where: scopedDocumentWhere(scope, id),
  });
  if (!row)
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Document not found',
    );
  return row;
}

/**
 * Compare-and-set issuance transition with its audit event in ONE database
 * transaction (official record). Returns false if another writer won.
 */
export async function transitionDocument(
  prisma: PrismaService,
  scope: Scope,
  row: IssuedDocumentRow,
  to: IssuanceState,
  action: string,
  data: Prisma.issued_documentsUpdateManyMutationInput = {},
): Promise<boolean> {
  assertIssuanceTransition(row.state, to);
  return prisma.$transaction(async (tx: IssuanceClient) => {
    const result = await tx.issued_documents.updateMany({
      where: {
        ...scopedDocumentWhere(scope, row.id),
        state: row.state,
        state_changed_at: row.state_changed_at,
      },
      data: { ...data, state: to, state_changed_at: new Date() },
    });
    if (result.count !== 1) return false;
    await tx.audit_logs.create({
      data: {
        tenant_id: scope.tenantId,
        user_id: scope.actorId,
        school_id: scope.organizationId,
        action,
        resource_type: 'issued_document',
        resource_id: row.id,
        changes: { from: row.state, to },
        status: 'success',
      },
    });
    return true;
  });
}

export interface IssuedDocumentView {
  id: string;
  purpose: string;
  state: string;
  stateChangedAt: string;
  ageSeconds: number;
  stuck: boolean;
  supersedesId: string | null;
  issuedAt: string | null;
}

export function toIssuedDocumentView(
  row: IssuedDocumentRow,
  now: Date = new Date(),
): IssuedDocumentView {
  return {
    id: row.id,
    purpose: row.purpose,
    state: row.state,
    stateChangedAt: row.state_changed_at.toISOString(),
    ageSeconds: issuanceAgeSeconds(row.state_changed_at, now),
    stuck: isIssuanceStuck(row.state, row.state_changed_at, now),
    supersedesId: row.supersedes_id,
    issuedAt: row.issued_at ? row.issued_at.toISOString() : null,
  };
}
