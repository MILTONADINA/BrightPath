import { Injectable } from '@nestjs/common';
import {
  PROVIDER_DATA_EXCHANGE_CAPABILITIES as CAP,
  assertProviderDataExchangeCapability,
} from '../common/capabilities/provider-data-exchange.capabilities';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDataExchangeImportDto } from './dto/provider-data-exchange-import.dto';
import {
  IMPORT_REFUSED_ACTION,
  IMPORT_RESOURCE_TYPE,
  evaluateImport,
  importDigest,
  importRefusal,
  refusalFromAuditFacts,
} from './provider-data-exchange-import.helper';
import {
  assertSameIntent,
  canonicalJson,
  writeExchangeAudit,
} from './provider-data-exchange.helper';
import { scalarText } from '../common/scalar-text.helper';

/**
 * FR-005 / US-74.2: inbound authoritative results (exam results, identity
 * results, external ledger entries). The `exchange.import.create` capability
 * is deny-by-default (OWNER-GRANT-001). Every request that passes it is still
 * refused in release 1 (O-74-3: no approved import connection); the refusal
 * records one payload-free denial audit fact, and a replayed intent_id returns
 * the original refusal without a second fact. Nothing is ever persisted as
 * authoritative and no ledger entry is ever auto-posted.
 */
@Injectable()
export class ProviderDataExchangeImportService {
  constructor(private readonly prisma: PrismaService) {}

  async importResults(
    actorId: string,
    tenantId: string,
    roles: string[],
    dto: ProviderDataExchangeImportDto,
  ): Promise<never> {
    assertProviderDataExchangeCapability(roles, CAP.IMPORT_CREATE);
    const organizationId = await resolveActorCapabilityOrganizationId(
      this.prisma,
      tenantId,
      actorId,
      roles,
    );
    const digest = importDigest(dto);
    const prior = await this.prisma.audit_logs.findFirst({
      where: {
        tenant_id: tenantId,
        school_id: organizationId,
        action: IMPORT_REFUSED_ACTION,
        resource_type: IMPORT_RESOURCE_TYPE,
        resource_id: dto.intent_id,
      },
      select: { changes: true },
    });
    if (prior) {
      const facts =
        prior.changes &&
        typeof prior.changes === 'object' &&
        !Array.isArray(prior.changes)
          ? (prior.changes as Record<string, unknown>)
          : {};
      assertSameIntent(scalarText(facts.request_digest), digest);
      throw refusalFromAuditFacts(dto, facts);
    }

    const evaluation = await evaluateImport(
      this.prisma,
      { tenantId, organizationId },
      dto,
    );
    await writeExchangeAudit(this.prisma, {
      tenantId,
      organizationId,
      actorId,
      action: IMPORT_REFUSED_ACTION,
      resourceType: IMPORT_RESOURCE_TYPE,
      resourceId: dto.intent_id,
      outcome: 'denied',
      facts: {
        intent_id: dto.intent_id,
        connection: dto.connection,
        kind: dto.kind,
        code: evaluation.code,
        record_count: dto.records.length,
        ambiguous_count: evaluation.ambiguous,
        unmapped_count: evaluation.unmapped,
        exact_count: evaluation.exact,
        persisted: false,
        request_digest: digest,
        corrections: canonicalJson(evaluation.corrections),
      },
    });
    throw importRefusal(
      dto,
      evaluation.code,
      evaluation.message,
      evaluation.corrections,
    );
  }
}
