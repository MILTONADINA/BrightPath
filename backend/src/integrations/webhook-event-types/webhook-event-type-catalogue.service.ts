/** feature 76 FR-014: the caller of the governed publication service for
 * `webhook_event_types`, and the two platform lists. */
import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CataloguePublicationService } from '../../platform/catalogue-publication.service';
import type { WebhookEventProjection } from '../../platform/catalogue-publication.types';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  WebhookEventTypeDecisionDto,
  WebhookEventTypeKeyDto,
  WebhookEventTypeSourceDto,
} from './webhook-event-type-catalogue.dto';

const FAMILY = 'webhook_event_types' as const;

interface SourceRow {
  source_ref: string;
  source_version: number;
  author_id: string;
  event_type: string;
  schema_version: string;
  payload_contract_ref: string;
  allowed_fields: string[];
  data_classes: string[];
  max_payload_bytes: number;
  decision: string | null;
  published: boolean;
}

@Injectable()
export class WebhookEventTypeCatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly publications: CataloguePublicationService,
  ) {}

  async stage(actorId: string, dto: WebhookEventTypeSourceDto) {
    const staged = await this.publications.stageSource(actorId, {
      sourceRef: dto.event_type,
      sourceVersion: dto.source_version,
      // The catalogue table keys on the event type: one publication each.
      publicationVersion: 1,
      supersedesId: null,
      effectiveFrom: new Date(dto.valid_from),
      effectiveTo: new Date(dto.valid_until),
      provenanceRef: dto.provenance_ref,
      reason: dto.reason,
      authorId: actorId,
      catalogueKey: dto.event_type,
      projection: {
        family: FAMILY,
        eventType: dto.event_type,
        schemaVersion: dto.schema_version,
        payloadContractRef: dto.payload_contract_ref,
        allowedFields: dto.allowed_fields,
        dataClasses: dto.data_classes,
        maxPayloadBytes: dto.max_payload_bytes,
      },
    });
    return {
      state: staged.state,
      source_ref: staged.sourceRef,
      source_version: staged.sourceVersion,
    };
  }

  async decide(actorId: string, dto: WebhookEventTypeDecisionDto) {
    const recorded = await this.publications.decideSource({
      ...this.key(dto),
      actorId,
      decision: dto.decision,
      reviewRef: dto.review_ref,
      reason: dto.reason,
    });
    return {
      decision: recorded.decision,
      decision_version: recorded.decision_version,
    };
  }

  publish(actorId: string, dto: WebhookEventTypeKeyDto) {
    return this.publications.publish({ ...this.key(dto), actorId });
  }

  async sources(actorId: string, limit = 25, after?: string) {
    const [ref, version] = after?.split('~') ?? [];
    const from = after
      ? Prisma.sql`AND (s.source_ref, s.source_version) > (${ref}, ${Number(version)})`
      : Prisma.empty;
    const found = await this.prisma.$queryRaw<SourceRow[]>(Prisma.sql`
      SELECT s.source_ref, s.source_version, s.author_id, s.event_type, s.schema_version,
        s.payload_contract_ref, s.allowed_fields, s.data_classes, s.max_payload_bytes,
        (SELECT d.decision FROM public.governed_catalogue_source_decisions d
          WHERE d.family = s.family AND d.source_ref = s.source_ref
            AND d.source_version = s.source_version
          ORDER BY d.decision_version DESC LIMIT 1) AS decision,
        EXISTS(SELECT 1 FROM public.governed_catalogue_publications p
          WHERE p.family = s.family AND p.source_ref = s.source_ref
            AND p.source_version = s.source_version) AS published
      FROM public.governed_catalogue_sources s
      WHERE s.family = ${FAMILY} ${from}
      ORDER BY s.source_ref, s.source_version
      LIMIT ${limit + 1}`);
    const rows = found.slice(0, limit);
    const last = rows.at(-1);
    const next_cursor =
      found.length > limit && last
        ? `${last.source_ref}~${last.source_version}`
        : null;
    const items = rows.map(({ author_id, decision, published, ...row }) => ({
      event_type: row.event_type,
      source_version: row.source_version,
      schema_version: row.schema_version,
      payload_contract_ref: row.payload_contract_ref,
      allowed_fields: row.allowed_fields,
      data_classes: row.data_classes,
      max_payload_bytes: row.max_payload_bytes,
      state: published ? 'published' : (decision ?? 'draft'),
      drafted_by_me: author_id === actorId,
    }));
    return { pagination: 'LIVE_KEYSET' as const, items, next_cursor };
  }

  async withdraw(actor: string, event_type: string, reason?: string) {
    const types = this.prisma.webhook_event_types;
    const where = { event_type, approved_at: { not: null } };
    const row = await types.findFirst({ where });
    if (!row) throw new ConflictException('Not published');
    if (reason !== undefined) {
      if (
        row.withdrawal_requested_by === actor &&
        row.withdrawal_reason === reason
      )
        return { state: row.withdrawn_at ? 'withdrawn' : 'requested' };
      const result = await types.updateMany({
        where: { ...where, withdrawal_requested_by: null, withdrawn_at: null },
        data: {
          withdrawal_requested_by: actor,
          withdrawal_requested_at: new Date(),
          withdrawal_reason: reason,
        },
      });
      if (!result.count) throw new ConflictException('Already requested');
      return { state: 'requested' };
    }
    if (!row.withdrawal_requested_by)
      throw new ConflictException('Request required');
    if (row.withdrawal_requested_by === actor)
      throw new ForbiddenException('Independent operator required');
    if (row.withdrawn_by === actor) return { state: 'withdrawn' };
    const result = await types.updateMany({
      where: {
        ...where,
        withdrawal_requested_by: row.withdrawal_requested_by,
        withdrawn_at: null,
      },
      data: { withdrawn_by: actor, withdrawn_at: new Date() },
    });
    if (!result.count) throw new ConflictException('Already withdrawn');
    return { state: 'withdrawn' };
  }

  async eventTypes(actor: string, limit = 25, after?: string) {
    const found = await this.prisma.webhook_event_types.findMany({
      where: after ? { event_type: { gt: after } } : {},
      orderBy: { event_type: 'asc' },
      take: limit + 1,
    });
    const rows = found.slice(0, limit);
    const items = rows.map((row) => ({
      event_type: row.event_type,
      schema_version: row.schema_version,
      payload_contract_ref: row.payload_contract_ref,
      data_classes: row.data_classes,
      approved: row.approved_at !== null && !row.withdrawn_at,
      version: row.withdrawn_at ? 2 : 1,
      state: row.withdrawn_at
        ? 'withdrawn'
        : row.withdrawal_requested_by
          ? 'requested'
          : row.approved_at
            ? 'published'
            : 'unapproved',
      withdrawal_reason: row.withdrawal_reason,
      requested_by_me: row.withdrawal_requested_by === actor,
    }));
    const next_cursor =
      found.length > limit ? (rows.at(-1)?.event_type ?? null) : null;
    return { pagination: 'LIVE_KEYSET' as const, items, next_cursor };
  }

  private key(dto: WebhookEventTypeKeyDto) {
    return {
      family: FAMILY,
      sourceRef: dto.event_type,
      sourceVersion: dto.source_version,
    };
  }
}
