import type { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  ictCapabilityDenied,
  type IctAdminScope,
} from './ict-admin-capability.guard';
import type {
  IctSeparateAuthority,
  IctServiceApprovedReferenceDto,
  IctServiceCreateDto,
  IctServiceUpdateDto,
  IctServiceRecordResponseDto,
  IctServiceStatus,
} from './ict-services.dto';

/**
 * Response allowlist for an ICT service record (SC-005): owner/status metadata
 * and approved references only. There is no credential column to select.
 */
export const ICT_SERVICE_SELECT = {
  id: true,
  organization_id: true,
  name: true,
  owner_id: true,
  status: true,
  approved_reference_kind: true,
  approved_reference: true,
  approved_reference_label: true,
  provider_account_ref: true,
  environment: true,
  separate_authority_dependencies: true,
  version: true,
  created_at: true,
  updated_at: true,
} as const satisfies Prisma.ict_service_recordsSelect;

export type IctServiceRow = Prisma.ict_service_recordsGetPayload<{
  select: typeof ICT_SERVICE_SELECT;
}>;

export function toIctServiceResponse(
  row: IctServiceRow,
): IctServiceRecordResponseDto {
  const reference =
    row.approved_reference_kind && row.approved_reference
      ? {
          kind: row.approved_reference_kind,
          identifier: row.approved_reference,
          label: row.approved_reference_label ?? null,
        }
      : null;
  return {
    id: row.id,
    organization_id: row.organization_id,
    name: row.name,
    owner_id: row.owner_id,
    status: row.status as IctServiceStatus,
    approved_reference: reference,
    provider_account_ref: row.provider_account_ref ?? null,
    environment: row.environment ?? null,
    separate_authority_dependencies:
      row.separate_authority_dependencies as IctSeparateAuthority[],
    grants_provider_activation: false,
    grants_secret_access: false,
    version: row.version,
    created_at: new Date(row.created_at).toISOString(),
    updated_at: new Date(row.updated_at).toISOString(),
  };
}

/** Leaf predicate: exactly the explicitly granted leaves, never absent. */
export function ictLeafPredicate(scope: IctAdminScope): { in: string[] } {
  return { in: scope.organizationIds };
}

/** Tenant AND leaf scope; `id` added by callers that address one record. */
export function ictServiceScopeWhere(
  scope: IctAdminScope,
  id?: string,
): Prisma.ict_service_recordsWhereInput {
  return {
    tenant_id: scope.tenantId,
    organization_id: ictLeafPredicate(scope),
    ...(id ? { id } : {}),
  };
}

export function ictNotFound(): DomainException {
  return new DomainException(
    ErrorCode.ICT_RESOURCE_NOT_FOUND,
    'The requested record was not found.',
  );
}

/** A leaf named by the caller must be one the capability was granted at. */
export function requireGrantedLeaf(
  scope: IctAdminScope,
  organizationId: string,
): string {
  if (!scope.organizationIds.includes(organizationId)) {
    throw ictCapabilityDenied();
  }
  return organizationId;
}

/** The owner must be a profile of the same tenant AND the same leaf school. */
export async function requireOwnerInLeaf(
  prisma: PrismaService | Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  ownerId: string,
): Promise<void> {
  const owner = await prisma.profiles.findFirst({
    where: {
      id: ownerId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { id: true },
  });
  if (!owner) throw ictNotFound();
}

/** Column mapping of the O-20-2 typed reference; `null` clears it. */
export function referenceColumns(
  reference: IctServiceApprovedReferenceDto | null | undefined,
): Pick<
  Prisma.ict_service_recordsUncheckedUpdateInput,
  'approved_reference_kind' | 'approved_reference' | 'approved_reference_label'
> {
  if (reference === undefined) return {};
  if (reference === null) {
    return {
      approved_reference_kind: null,
      approved_reference: null,
      approved_reference_label: null,
    };
  }
  return {
    approved_reference_kind: reference.kind,
    approved_reference: reference.identifier,
    approved_reference_label: reference.label ?? null,
  };
}

/** Audit payload: field names and version only, never reference values. */
export function ictServiceAuditChanges(
  fields: readonly string[],
  version: number,
): Record<string, unknown> {
  return {
    fields: [...fields].sort(),
    version,
    grants_provider_activation: false,
    grants_secret_access: false,
  };
}

/** Insert data for a new record: metadata columns only, scope server-set. */
export function ictServiceCreateData(
  scope: IctAdminScope,
  organizationId: string,
  dto: IctServiceCreateDto,
): Prisma.ict_service_recordsUncheckedCreateInput {
  return {
    tenant_id: scope.tenantId,
    organization_id: organizationId,
    name: dto.name,
    owner_id: dto.owner_id,
    status: dto.status,
    ...(referenceColumns(dto.approved_reference ?? null) as {
      approved_reference_kind: string | null;
      approved_reference: string | null;
      approved_reference_label: string | null;
    }),
    provider_account_ref: dto.provider_account_ref ?? null,
    environment: dto.environment ?? null,
    separate_authority_dependencies: dto.separate_authority_dependencies,
    created_by: scope.actorId,
    updated_by: scope.actorId,
  };
}

/** Update data: only supplied fields, plus version bump and actor stamp. */
export function ictServiceUpdateData(
  actorId: string,
  dto: IctServiceUpdateDto,
): Prisma.ict_service_recordsUncheckedUpdateManyInput {
  const optional = <K extends keyof IctServiceUpdateDto>(key: K) =>
    dto[key] !== undefined ? { [key]: dto[key] } : {};
  return {
    ...optional('name'),
    ...optional('owner_id'),
    ...optional('status'),
    ...referenceColumns(dto.approved_reference),
    ...optional('provider_account_ref'),
    ...optional('environment'),
    ...optional('separate_authority_dependencies'),
    version: { increment: 1 },
    updated_by: actorId,
    updated_at: new Date(),
  } as Prisma.ict_service_recordsUncheckedUpdateManyInput;
}
