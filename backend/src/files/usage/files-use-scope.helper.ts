import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  requiredOrganizationRecordScopeWhere,
  resolveActorOrganizationScope,
} from '../../common/organization-scope.helper';
import {
  DurableProcessFilesUseCapability,
  FilesUseGrantSource,
} from '../../common/capabilities/durable-process-files-use.capabilities';
import { FileRecordResolver, findRecordResolver } from './files-use-policy';

/** The authenticated caller, as the controllers extract it. */
export interface FilesUseCaller {
  tenantId: string;
  userId: string;
}

/** The `file_objects` columns the files-use code reads. Never sent to clients. */
export interface ScopedFileObject {
  id: string;
  tenant_id: string;
  organization_id: string;
  state: string;
  server_path: string;
  purpose: string;
  bytes: bigint | number;
  checksum: string;
  content_type: string;
  legal_hold: boolean;
  created_by: string | null;
}

const OBJECT_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  state: true,
  server_path: true,
  purpose: true,
  bytes: true,
  checksum: true,
  content_type: true,
  legal_hold: true,
  created_by: true,
} as const;

/** One existence-hiding answer for every "you cannot see this object" case. */
export function fileNotFound(): DomainException {
  return new DomainException(ErrorCode.FILE_NOT_FOUND, 'File not found');
}

/** One existence-hiding answer for every "you cannot use this record" case. */
export function recordNotFound(): DomainException {
  return new DomainException(
    ErrorCode.FILE_RECORD_NOT_FOUND,
    'Record not found',
  );
}

/**
 * Load an object the caller may address: same tenant AND inside one of the
 * caller's schools (explicit predicates; Prisma bypasses RLS). `extra` adds
 * further predicates (e.g. `created_by` for the cross-caller rule).
 */
export async function loadScopedFileObject(
  prisma: PrismaService,
  caller: FilesUseCaller,
  objectId: string,
  extra: Record<string, unknown> = {},
): Promise<ScopedFileObject> {
  const scope = await resolveActorOrganizationScope(
    prisma,
    caller.tenantId,
    caller.userId,
  );
  const object = (await prisma.file_objects.findFirst({
    where: {
      id: objectId,
      tenant_id: caller.tenantId,
      ...requiredOrganizationRecordScopeWhere(scope),
      ...extra,
    },
    select: OBJECT_SELECT,
  })) as ScopedFileObject | null;
  if (!object) throw fileNotFound();
  return object;
}

/**
 * Row-lock one object inside a transaction, re-predicated on tenant AND school,
 * and return its current state. Attach and cleanup both take this lock, so an
 * attach can never interleave with a purge decision on the same object.
 */
export async function lockFileObjectState(
  tx: Prisma.TransactionClient,
  object: Pick<ScopedFileObject, 'id' | 'tenant_id' | 'organization_id'>,
): Promise<{
  state: string;
  checksum: string;
  server_path: string;
  legal_hold: boolean;
} | null> {
  const rows = await tx.$queryRaw<
    Array<{
      state: string;
      checksum: string;
      server_path: string;
      legal_hold: boolean;
    }>
  >`SELECT state, checksum, server_path, legal_hold
      FROM public.file_objects
     WHERE id = ${object.id}::uuid
       AND tenant_id = ${object.tenant_id}::uuid
       AND organization_id = ${object.organization_id}::uuid
     FOR UPDATE`;
  return rows[0] ?? null;
}

/**
 * Authorize one capability on one business record under CURRENT state: the
 * record type/purpose must be registered, the capability must be held now, and
 * the record must resolve live inside the object's tenant and school. Every
 * failure is the same existence-hiding 404 so no other record or application
 * leaks (BP-BLUEPRINT-0194-R02-AC-001).
 */
export async function authorizeRecordCapability(args: {
  tx: Prisma.TransactionClient;
  grants: FilesUseGrantSource;
  resolvers: readonly FileRecordResolver[];
  capability: DurableProcessFilesUseCapability;
  caller: FilesUseCaller;
  organizationId: string;
  recordType: string;
  recordId: string;
  purpose: string;
}): Promise<void> {
  const resolver = findRecordResolver(
    args.resolvers,
    args.recordType,
    args.purpose,
  );
  if (!resolver) {
    throw new DomainException(
      ErrorCode.FILE_RECORD_TYPE_UNSUPPORTED,
      'This record type and purpose do not accept files',
    );
  }
  const held = await args.grants.holds({
    capability: args.capability,
    tenantId: args.caller.tenantId,
    organizationId: args.organizationId,
    actorUserId: args.caller.userId,
    recordType: args.recordType,
    recordId: args.recordId,
    purpose: args.purpose,
  });
  if (!held) throw recordNotFound();
  const record = await resolver.resolve(args.tx, {
    tenantId: args.caller.tenantId,
    organizationId: args.organizationId,
    recordId: args.recordId,
  });
  if (!record || !record.live) throw recordNotFound();
}

/** In-transaction audit row for a protected files-use mutation. */
export async function writeFilesUseAudit(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    organizationId: string;
    userId: string | null;
    action: string;
    resourceType: string;
    resourceId: string;
    changes: Prisma.InputJsonValue;
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: args.tenantId,
      school_id: args.organizationId,
      user_id: args.userId,
      action: args.action,
      resource_type: args.resourceType,
      resource_id: args.resourceId,
      changes: args.changes,
      status: 'SUCCESS',
    },
  });
}
