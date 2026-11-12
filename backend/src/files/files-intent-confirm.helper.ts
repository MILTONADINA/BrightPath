/**
 * Feature 26 FR-012 (BP-FILE-TRANSFER-001): confirm binds to the server-issued
 * reservation by `intentId`.
 *
 * The object path is read from the tenant- and school-scoped reservation the
 * server issued; the client no longer submits it. A legacy client path that
 * is present must equal the reserved path exactly, or the confirmation is
 * refused (STORAGE.TRANSFER.CLIENT_PATH_REFUSED) before any storage read. A
 * reservation of another tenant, another requester, another category or a
 * school the caller no longer holds a role in answers the same
 * RESERVATION_NOT_FOUND, so a foreign intent id discloses nothing.
 *
 * BP-BLUEPRINT-0214-R05: binding an application/health/identity entity on
 * confirm is refused; the confirm carries no attachment authorization, and
 * attachment is a later, separately authorized USABLE -> ATTACHED transition.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  resolveActorOrganizationScope,
  scopeCoversRecordOrganization,
} from '../common/organization-scope.helper';
import { sensitiveBindingRefusedOnConfirm } from '../common/custody/sensitive-document-attachment.policy';
import { PrismaService } from '../prisma/prisma.service';
import { selectServerObjectPath } from '../storage/storage-transfer.helper';
import {
  StorageTransferErrorCode,
  StorageTransferException,
} from '../storage/storage-transfer.errors';

export interface IntentConfirmInput {
  tenantId: string;
  userId: string;
  intentId: string;
  category: string;
  /** Deprecated client-submitted path; compared, never trusted. */
  clientPath?: string | null;
  entityType?: string | null;
}

export interface ResolvedIntentConfirm {
  intentId: string;
  path: string;
  organizationId: string | null;
}

function reservationNotFound(): never {
  throw new StorageTransferException(
    StorageTransferErrorCode.RESERVATION_NOT_FOUND,
    'No upload reservation with this id is available to the caller',
  );
}

/** Refuse a sensitive entity binding on confirm (BP-BLUEPRINT-0214-R05). */
export function assertConfirmDoesNotAttachSensitiveDocument(
  entityType: string | null | undefined,
): void {
  const documentClass = sensitiveBindingRefusedOnConfirm(entityType);
  if (documentClass) {
    throw new DomainException(
      ErrorCode.FILE_ATTACHMENT_AUTHORIZATION_REQUIRED,
      'An application, health or identity document cannot attach on confirm; ' +
        'confirm without an entity and request a separate attachment authorization',
      { documentClass },
    );
  }
}

/**
 * Resolve the server-selected object path for a confirm. Tenant, requester
 * and category are explicit predicates; the school is re-checked against the
 * caller's CURRENT role rows, never against a client-supplied school.
 */
export async function resolveIntentConfirmPath(
  prisma: PrismaService,
  input: IntentConfirmInput,
): Promise<ResolvedIntentConfirm> {
  assertConfirmDoesNotAttachSensitiveDocument(input.entityType);

  const intent = await prisma.file_upload_intents.findFirst({
    where: {
      id: input.intentId,
      tenant_id: input.tenantId,
      requested_by: input.userId,
      category: input.category,
    },
    select: { id: true, path: true, organization_id: true },
  });
  if (!intent) reservationNotFound();

  const scope = await resolveActorOrganizationScope(
    prisma,
    input.tenantId,
    input.userId,
  );
  if (!scopeCoversRecordOrganization(scope, intent.organization_id)) {
    reservationNotFound();
  }

  const path = selectServerObjectPath(
    { objectPath: intent.path },
    input.clientPath,
  );
  return {
    intentId: intent.id,
    path,
    organizationId: intent.organization_id ?? null,
  };
}
