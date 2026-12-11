import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { ATTACHABLE_STATE } from './files-use-states';
import {
  authorizeRecordCapability,
  FilesUseCaller,
  ScopedFileObject,
} from './files-use-scope.helper';
import { FilesUseGrantSource } from '../../common/capabilities/durable-process-files-use.capabilities';
import { FileRecordResolver } from './files-use-policy';
import {
  DurableProcessAttachFileDto,
  DurableProcessAttachmentResponseDto,
} from './dto/files-use-attach.dto';

/** The `file_attachments` columns the attach path reads back. */
export interface AttachmentRow {
  id: string;
  object_id: string;
  record_type: string;
  record_id: string;
  purpose: string;
  revoked_at: Date | null;
  created_at: Date;
}

/**
 * Pre-transaction checks that need no lock. They are repeated (state) under
 * the row lock inside the transaction; this early pass only avoids opening a
 * transaction for a request that can never succeed.
 *
 * - QUARANTINED / REJECTED / EXPIRED / RESERVED / PURGED: never attachable;
 *   "confirmed" is not "usable" (BP-BLUEPRINT-0638-AC-001, 0401-R02).
 * - The attach purpose must equal the purpose the object was reserved for:
 *   reserve/confirm bound the object to it (BP-BLUEPRINT-0062-R02-AC-001).
 */
export function assertAttachPreconditions(
  object: Pick<ScopedFileObject, 'state' | 'purpose'>,
  dto: Pick<DurableProcessAttachFileDto, 'purpose'>,
): void {
  if (object.state !== ATTACHABLE_STATE) {
    throw new DomainException(
      ErrorCode.FILE_NOT_USABLE,
      'The file is not available for attachment',
    );
  }
  if (object.purpose !== dto.purpose) {
    throw new DomainException(
      ErrorCode.FILE_PURPOSE_MISMATCH,
      'The attachment purpose does not match the purpose the file was uploaded for',
    );
  }
}

/**
 * An earlier attach by the same caller with the same intent id, scoped to the
 * object's tenant and school. Returns it when it is the identical request
 * (idempotent replay); throws when the intent id was used for something else
 * or the earlier link has since been revoked (a revoked link is not revived).
 */
export async function findIntentReplay(
  prisma: PrismaService,
  object: Pick<ScopedFileObject, 'id' | 'tenant_id' | 'organization_id'>,
  caller: FilesUseCaller,
  dto: DurableProcessAttachFileDto,
  authority: {
    grants: FilesUseGrantSource;
    resolvers: readonly FileRecordResolver[];
  },
): Promise<AttachmentRow | null> {
  const prior: AttachmentRow | null = await prisma.file_attachments.findFirst({
    where: {
      tenant_id: object.tenant_id,
      organization_id: object.organization_id,
      created_by: caller.userId,
      intent_id: dto.intent_id,
    },
    select: {
      id: true,
      object_id: true,
      record_type: true,
      record_id: true,
      purpose: true,
      revoked_at: true,
      created_at: true,
    },
  });
  if (!prior) return null;
  const identical =
    prior.object_id === object.id &&
    prior.record_type === dto.record_ref.type &&
    prior.record_id === dto.record_ref.id &&
    prior.purpose === dto.purpose;
  if (!identical || prior.revoked_at !== null) {
    throw new DomainException(
      ErrorCode.FILE_ATTACH_INTENT_CONFLICT,
      'This intent id was already used for a different or revoked attachment',
    );
  }
  // SEC-044: stored success is not authority, including the unique-race path.
  await authorizeRecordCapability({
    tx: prisma,
    ...authority,
    capability: 'file.attach',
    caller,
    organizationId: object.organization_id,
    recordType: prior.record_type,
    recordId: prior.record_id,
    purpose: prior.purpose,
  });
  return prior;
}

export function isUniqueViolation(e: unknown): boolean {
  return (
    e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002'
  );
}

export function toAttachmentResponse(
  row: AttachmentRow,
  replayed: boolean,
): DurableProcessAttachmentResponseDto {
  return {
    id: row.id,
    object_id: row.object_id,
    record_type: row.record_type,
    record_id: row.record_id,
    purpose: row.purpose,
    created_at: row.created_at.toISOString(),
    replayed,
  };
}
