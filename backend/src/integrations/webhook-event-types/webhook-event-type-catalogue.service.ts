/** feature 76 FR-014: the caller of the governed publication service for
 * `webhook_event_types`, and the two platform lists. */
import { Injectable } from '@nestjs/common';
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
  source_version: number;
  author_id: string;
  body: { projection: WebhookEventProjection };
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

  async sources(actorId: string, page: number, limit: number) {
    const [rows, counted] = await Promise.all([
      this.prisma.$queryRaw<SourceRow[]>(Prisma.sql`
        SELECT s.source_version, s.author_id, s.body,
          (SELECT d.decision FROM public.governed_catalogue_source_decisions d
            WHERE d.family = s.family AND d.source_ref = s.source_ref
              AND d.source_version = s.source_version AND d.scope_key = s.scope_key
            ORDER BY d.decision_version DESC LIMIT 1) AS decision,
          EXISTS(SELECT 1 FROM public.governed_catalogue_publications p
            WHERE p.family = s.family AND p.source_ref = s.source_ref
              AND p.source_version = s.source_version AND p.scope_key = s.scope_key) AS published
        FROM public.governed_catalogue_sources s
        WHERE s.family = ${FAMILY} AND s.scope_key = 'platform'
        ORDER BY s.created_at DESC, s.source_ref, s.source_version
        LIMIT ${limit} OFFSET ${(page - 1) * limit}`),
      this.prisma.$queryRaw<{ total: number }[]>(Prisma.sql`
        SELECT count(*)::int AS total FROM public.governed_catalogue_sources
        WHERE family = ${FAMILY} AND scope_key = 'platform'`),
    ]);
    const items = rows.map(({ body: { projection: p }, ...row }) => ({
      event_type: p.eventType,
      source_version: row.source_version,
      schema_version: p.schemaVersion,
      payload_contract_ref: p.payloadContractRef,
      allowed_fields: p.allowedFields,
      data_classes: p.dataClasses,
      max_payload_bytes: p.maxPayloadBytes,
      state: row.published ? 'published' : (row.decision ?? 'draft'),
      drafted_by_me: row.author_id === actorId,
    }));
    return { items, total: counted[0]?.total ?? 0, page, limit };
  }

  async eventTypes(page: number, limit: number) {
    const [rows, total] = await Promise.all([
      this.prisma.webhook_event_types.findMany({
        orderBy: { event_type: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.webhook_event_types.count(),
    ]);
    const items = rows.map((row) => ({
      event_type: row.event_type,
      schema_version: row.schema_version,
      payload_contract_ref: row.payload_contract_ref,
      data_classes: row.data_classes,
      approved: row.approved_at !== null,
    }));
    return { items, total, page, limit };
  }

  private key(dto: WebhookEventTypeKeyDto) {
    return {
      family: FAMILY,
      sourceRef: dto.event_type,
      sourceVersion: dto.source_version,
    };
  }
}
