import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { DomainPersistenceTenantConfigVersionView } from './dto/domain-persistence-config.dto';

export type VersionRow = {
  tenant_id: string;
  key: string;
  organization_id: string;
  version: number;
  schema_version: number;
  effective_from: Date;
  value: Prisma.JsonValue;
  request_digest: string;
};

export const VERSION_SELECT = {
  tenant_id: true,
  key: true,
  organization_id: true,
  version: true,
  schema_version: true,
  effective_from: true,
  value: true,
  request_digest: true,
} as const;

export function scoped(row: VersionRow) {
  return {
    ...row,
    tenantId: row.tenant_id,
    organizationId: row.organization_id,
  };
}

export function versionConflict(): DomainException {
  return new DomainException(
    ErrorCode.TENANT_CONFIG_VERSION_CONFLICT,
    'Configuration changed since base_version',
  );
}

export function versionView(
  row: VersionRow,
): DomainPersistenceTenantConfigVersionView {
  return {
    key: row.key,
    organization_id: row.organization_id,
    version: row.version,
    schema_version: row.schema_version,
    effective_from: row.effective_from.toISOString().slice(0, 10),
    value: row.value,
  };
}
