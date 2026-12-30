import { Injectable } from '@nestjs/common';
import {
  PROVIDER_DATA_EXCHANGE_CAPABILITIES as CAP,
  ProviderDataExchangeCapability,
  assertProviderDataExchangeCapability,
} from '../common/capabilities/provider-data-exchange.capabilities';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDataExchangeListQueryDto } from './dto/provider-data-exchange-list.dto';
import {
  SNAPSHOT_SELECT,
  toSnapshotView,
} from './provider-data-exchange-export.helper';
import {
  RECIPIENT_SELECT,
  toRecipientView,
} from './provider-data-exchange-recipient.service';
import {
  SUBMISSION_SELECT,
  SubmissionRow,
} from './provider-data-exchange-view.helper';

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

type Keyset = { created_at: Date; id: string };

function keysetWhere(cursor: string | undefined) {
  if (!cursor) return {};
  const [at, id] = cursor.split('~');
  const created = new Date(at);
  return {
    OR: [
      { created_at: { lt: created } },
      { created_at: created, id: { lt: id } },
    ],
  };
}

function page<R extends Keyset, V>(
  rows: R[],
  limit: number,
  view: (r: R) => V,
) {
  const items = rows.slice(0, limit);
  const last = items[items.length - 1];
  return {
    items: items.map(view),
    next_cursor:
      rows.length > limit && last
        ? `${last.created_at.toISOString()}~${last.id}`
        : null,
  };
}

function toSubmissionSummary(r: SubmissionRow) {
  return {
    id: r.id,
    connection: r.connection,
    schema_version: r.requested_version,
    purpose: r.purpose,
    status: r.status,
    refusal_code: r.refusal_code,
    record_count: r.record_count,
    accepted_count: r.accepted_count,
    is_partial: r.is_partial,
    corrects_submission_id: r.corrects_submission_id,
    created_at: r.created_at.toISOString(),
  };
}

/**
 * Bounded, keyset-paged reads for the "Exports and submissions" view. Every
 * read needs its deny-by-default catalogue capability and carries explicit
 * tenant AND school predicates (Prisma bypasses RLS). Addresses, payloads and
 * digests are never returned.
 */
@Injectable()
export class ProviderDataExchangeListService {
  constructor(private readonly prisma: PrismaService) {}

  private async scope(
    actorId: string,
    tenantId: string,
    roles: string[],
    capability: ProviderDataExchangeCapability,
  ) {
    assertProviderDataExchangeCapability(roles, capability);
    const organizationId = await resolveActorCapabilityOrganizationId(
      this.prisma,
      tenantId,
      actorId,
      roles,
    );
    return { tenant_id: tenantId, organization_id: organizationId };
  }

  private bounds(query: ProviderDataExchangeListQueryDto) {
    const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
    return {
      limit,
      orderBy: [{ created_at: 'desc' as const }, { id: 'desc' as const }],
      take: limit + 1,
    };
  }

  async recipients(
    actorId: string,
    tenantId: string,
    roles: string[],
    query: ProviderDataExchangeListQueryDto,
  ) {
    const scope = await this.scope(
      actorId,
      tenantId,
      roles,
      CAP.RECIPIENT_MANAGE,
    );
    const { limit, orderBy, take } = this.bounds(query);
    const rows = await this.prisma.external_recipients.findMany({
      where: { ...scope, ...keysetWhere(query.cursor) },
      select: RECIPIENT_SELECT,
      orderBy,
      take,
    });
    return page(rows, limit, toRecipientView);
  }

  async submissions(
    actorId: string,
    tenantId: string,
    roles: string[],
    query: ProviderDataExchangeListQueryDto,
  ) {
    const scope = await this.scope(
      actorId,
      tenantId,
      roles,
      CAP.SUBMISSION_READ,
    );
    const { limit, orderBy, take } = this.bounds(query);
    const rows = await this.prisma.exchange_submissions.findMany({
      where: { ...scope, ...keysetWhere(query.cursor) },
      select: SUBMISSION_SELECT,
      orderBy,
      take,
    });
    return page(rows, limit, toSubmissionSummary);
  }

  async exportSnapshots(
    actorId: string,
    tenantId: string,
    roles: string[],
    query: ProviderDataExchangeListQueryDto,
  ) {
    const scope = await this.scope(
      actorId,
      tenantId,
      roles,
      CAP.EXPORT_GENERATE,
    );
    const { limit, orderBy, take } = this.bounds(query);
    const rows = await this.prisma.export_snapshots.findMany({
      where: { ...scope, ...keysetWhere(query.cursor) },
      select: SNAPSHOT_SELECT,
      orderBy,
      take,
    });
    return page(rows, limit, toSnapshotView);
  }
}
