/**
 * FR-004 / FR-006 / INV-AUTHZ-001: the legacy export routes come under the
 * BP-EXPORT-001 lifecycle. An ADMIN or PRINCIPAL role rank only admits the
 * request; the export additionally needs the `export.generate` catalogue
 * capability (deny-by-default, OWNER-GRANT-001), a stated purpose, a recipient
 * verified and unexpired for that purpose inside the caller's tenant and
 * school, an approved column allowlist and an approved snapshot expiry. In
 * release 1 none of these exist (OWNER-EXPORT-001), so every legacy export is
 * refused. Each refusal is a typed DomainException plus one payload-free
 * `export.refused` audit fact; it is evaluated before any dataset read.
 */
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { isUUID } from 'class-validator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  PROVIDER_DATA_EXCHANGE_CAPABILITIES as CAP,
  holdsProviderDataExchangeCapability,
} from '../common/capabilities/provider-data-exchange.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { deriveExportColumns } from '../common/graph-provider-data-exchange-policy-helper';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import type {
  ExportLifecycleCarrier,
  LegacyExportDataset,
} from './export-lifecycle.helper';
import { checkRecipientForPurpose } from './provider-data-exchange-export.helper';
import {
  PROVIDER_DATA_EXCHANGE_EXPORT_POLICY,
  writeExchangeAudit,
} from './provider-data-exchange.helper';

const EXPORT_LIFECYCLE_DATASET = 'bp_export_lifecycle_dataset';
const PURPOSE = /^[a-z][a-z0-9_.-]{1,63}$/;

/** Declares which dataset a legacy export handler discloses. */
export const ExportLifecycleDataset = (dataset: LegacyExportDataset) =>
  SetMetadata(EXPORT_LIFECYCLE_DATASET, dataset);

/**
 * Purpose -> column allowlists for the legacy routes. OWNER-EXPORT-001 is
 * undecided (release 1: no exports), so every allowlist is empty and every
 * purpose is refused; there is no implicit "all columns" default.
 */
export const LEGACY_EXPORT_ALLOWLISTS: Readonly<
  Record<LegacyExportDataset, Readonly<Record<string, readonly string[]>>>
> = {
  students: PROVIDER_DATA_EXCHANGE_EXPORT_POLICY.allowlistByDataset.students,
  staff: PROVIDER_DATA_EXCHANGE_EXPORT_POLICY.allowlistByDataset.staff,
  grades: {},
};

type LifecycleRequest = AuthenticatedRequest &
  ExportLifecycleCarrier & { query: Record<string, unknown> };

@Injectable()
export class ExportLifecycleGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<LifecycleRequest>();
    const dataset = this.reflector.get<LegacyExportDataset | undefined>(
      EXPORT_LIFECYCLE_DATASET,
      context.getHandler(),
    );
    const tenantId = requestTenantId(req);
    const actorId = requestActorId(req);
    const roles: string[] = req.authorizedRoles ?? req.userRoles ?? [];
    const rawPurpose = req.query?.purpose;
    const rawRecipient = req.query?.recipient_id;
    // Only validated identifiers ever reach the audit fact; raw input never does.
    const purpose =
      typeof rawPurpose === 'string' && PURPOSE.test(rawPurpose)
        ? rawPurpose
        : null;
    const recipientId =
      typeof rawRecipient === 'string' && isUUID(rawRecipient)
        ? rawRecipient
        : null;

    const deny = async (
      code: ErrorCode,
      message: string,
      organizationId: string | null,
    ): Promise<never> => {
      await writeExchangeAudit(this.prisma, {
        tenantId,
        organizationId,
        actorId,
        action: 'export.refused',
        resourceType: 'export',
        resourceId: null,
        outcome: 'denied',
        facts: {
          dataset: dataset ?? null,
          purpose,
          recipient_id: recipientId,
          code,
        },
      });
      throw new DomainException(
        code,
        message,
        code === ErrorCode.EXPORT_CAPABILITY_REQUIRED
          ? { capability: CAP.EXPORT_GENERATE }
          : undefined,
      );
    };

    if (!dataset) {
      return deny(
        ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED,
        'This route declares no export dataset',
        null,
      );
    }
    if (!holdsProviderDataExchangeCapability(roles, CAP.EXPORT_GENERATE)) {
      return deny(
        ErrorCode.EXPORT_CAPABILITY_REQUIRED,
        `Missing capability ${CAP.EXPORT_GENERATE}`,
        null,
      );
    }
    if (!purpose) {
      return deny(
        ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED,
        'A stated purpose is required for every export',
        null,
      );
    }
    if (!recipientId) {
      return deny(
        ErrorCode.RECIPIENT_NOT_VERIFIED,
        'A verified recipient is required for every export',
        null,
      );
    }
    const organizationId = await resolveActorCapabilityOrganizationId(
      this.prisma,
      tenantId,
      actorId,
      roles,
    );
    const recipientDenial = await checkRecipientForPurpose(
      this.prisma,
      { tenant_id: tenantId, organization_id: organizationId },
      recipientId,
      purpose,
      new Date(),
    );
    if (recipientDenial) {
      return deny(
        recipientDenial.code,
        recipientDenial.message,
        organizationId,
      );
    }
    const columns = deriveExportColumns({
      purpose,
      allowlistByPurpose: LEGACY_EXPORT_ALLOWLISTS[dataset],
      requestedColumns: [],
    });
    if (!columns.allowed) {
      return deny(columns.code, columns.reason, organizationId);
    }
    if (PROVIDER_DATA_EXCHANGE_EXPORT_POLICY.snapshotTtlMs === null) {
      return deny(
        ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED,
        'Exports are disabled until an approved expiry exists (OWNER-EXPORT-001)',
        organizationId,
      );
    }
    req.exportLifecycle = {
      dataset,
      purpose,
      recipientId,
      organizationId,
      columns: columns.value,
    };
    return true;
  }
}
