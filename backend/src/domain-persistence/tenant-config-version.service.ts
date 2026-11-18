import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  discloseOrCount,
  principalForVerifiedSchool,
} from '../common/domain-persistence-review/disclosure-wiring.helper';
import {
  intentReused,
  isUniqueViolation,
  persistenceNotFound,
  requestDigest,
  type DomainPersistenceActor,
} from './domain-persistence-identity.helper';
import type {
  DomainPersistencePutTenantConfigDto,
  DomainPersistenceTenantConfigVersionView,
} from './dto/domain-persistence-config.dto';
import {
  tenantConfigDefinition,
  tenantConfigValueValid,
} from './tenant-config-registry.helper';
import { assertTenantAcceptsNewEffects } from './tenant-effect-gate.helper';

type VersionRow = {
  tenant_id: string;
  key: string;
  organization_id: string;
  version: number;
  schema_version: number;
  effective_from: Date;
  value: Prisma.JsonValue;
  request_digest: string;
};

const VERSION_SELECT = {
  tenant_id: true,
  key: true,
  organization_id: true,
  version: true,
  schema_version: true,
  effective_from: true,
  value: true,
  request_digest: true,
} as const;

/**
 * BP-TENANT-CONFIG-VERSION-001 (feature 14): a tenant override is a separate,
 * append-only, versioned row scoped to tenant + leaf school. It never writes
 * the platform catalogue, a request without tenant scope never selects an
 * override, and a historical civil day keeps the version effective then.
 * FR-003: every row is projected only through discloseOrCount; FR-011: a
 * write on an archived tenant is refused at effect time inside the tx.
 */
@Injectable()
export class TenantConfigVersionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async put(
    actor: DomainPersistenceActor,
    key: string,
    dto: DomainPersistencePutTenantConfigDto,
  ): Promise<DomainPersistenceTenantConfigVersionView> {
    const scope = await this.resolveScope(actor, dto.organization_id);
    const definition = tenantConfigDefinition(key);
    if (!definition) {
      throw new DomainException(
        ErrorCode.TENANT_CONFIG_KEY_UNKNOWN,
        'Configuration key is not registered',
      );
    }
    if (!tenantConfigValueValid(definition, dto.value)) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'Configuration value is invalid for this key',
      );
    }
    const digest = requestDigest({ key, ...dto, intent_id: undefined });
    const prior = await this.prisma.tenant_config_versions.findFirst({
      where: { tenant_id: scope.tenant_id, intent_id: dto.intent_id },
      select: VERSION_SELECT,
    });
    if (prior) {
      // Another school's row under the same intent is never projected.
      const principal = principalForVerifiedSchool(actor.tenantId, actor.scope, scope.organization_id);
      const op = 'settings.tenant-config.put.replay' as const;
      const view = discloseOrCount(op, principal, this.scoped(prior), true, (r) => this.view(r));
      if (!view || prior.request_digest !== digest) throw intentReused();
      return view;
    }
    const effectiveFrom = new Date(
      await resolveTenantLocalDate(this.prisma, scope.tenant_id),
    );
    try {
      return await this.prisma.$transaction(async (tx) => {
        await assertTenantAcceptsNewEffects(tx, scope.tenant_id, { kind: 'session' });
        const latest = await tx.tenant_config_versions.findFirst({
          where: { ...scope, key },
          orderBy: { version: 'desc' },
          select: { version: true },
        });
        const current = latest?.version ?? 0;
        if (dto.base_version !== current) throw this.versionConflict();
        const row = await tx.tenant_config_versions.create({
          data: {
            ...scope,
            key,
            value: dto.value as Prisma.InputJsonValue,
            schema_version: definition.schemaVersion,
            version: current + 1,
            effective_from: effectiveFrom,
            intent_id: dto.intent_id,
            request_digest: digest,
            created_by: actor.actorId,
          },
          select: VERSION_SELECT,
        });
        await this.audit.logAwait(
          {
            tenantId: scope.tenant_id,
            userId: actor.actorId,
            action: 'CREATE',
            resourceType: 'TenantConfigVersion',
            changes: { key, version: row.version },
          },
          { tx },
        );
        return this.view(row);
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw this.versionConflict();
      throw error;
    }
  }

  /** Version effective on a civil day; missing tenant or school scope selects nothing. */
  async effectiveOn(
    scope: { tenantId: string | null; organizationId: string | null },
    key: string,
    civilDay: Date,
  ): Promise<DomainPersistenceTenantConfigVersionView | null> {
    if (!scope.tenantId || !scope.organizationId) return null;
    const row = await this.prisma.tenant_config_versions.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        key,
        effective_from: { lte: civilDay },
      },
      orderBy: [{ effective_from: 'desc' }, { version: 'desc' }],
      select: VERSION_SELECT,
    });
    const principal = { tenantId: scope.tenantId, organizationIds: [scope.organizationId] };
    const op = 'settings.tenant-config.effective' as const;
    return discloseOrCount(op, principal, row && this.scoped(row), true, (r) => this.view(r));
  }

  private scoped(row: VersionRow) {
    return { ...row, tenantId: row.tenant_id, organizationId: row.organization_id };
  }

  private async resolveScope(actor: DomainPersistenceActor, organizationId: string) {
    if (!scopeCoversOrganization(actor.scope, organizationId)) {
      throw persistenceNotFound('School');
    }
    const school = await this.prisma.organizations.findFirst({
      where: { id: organizationId, tenant_id: actor.tenantId },
      select: { id: true },
    });
    if (!school) throw persistenceNotFound('School');
    return { tenant_id: actor.tenantId, organization_id: organizationId };
  }

  private versionConflict(): DomainException {
    return new DomainException(
      ErrorCode.TENANT_CONFIG_VERSION_CONFLICT,
      'Configuration changed since base_version',
    );
  }

  private view(row: VersionRow): DomainPersistenceTenantConfigVersionView {
    return {
      key: row.key,
      organization_id: row.organization_id,
      version: row.version,
      schema_version: row.schema_version,
      effective_from: row.effective_from.toISOString().slice(0, 10),
      value: row.value,
    };
  }
}
