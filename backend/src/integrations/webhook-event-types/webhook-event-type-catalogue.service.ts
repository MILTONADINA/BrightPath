/** feature 76 FR-014: the caller of the governed publication service for
 * `webhook_event_types`, and the two platform lists. */
import { Injectable } from '@nestjs/common';
import {
  checkWebhookText,
  requireConnectorText,
  shownConnectorText,
} from '../../common/connector-text.helper';
import { withdrawType } from './withdraw-type.helper';
import { Prisma } from '@prisma/client';
import { CataloguePublicationService } from '../../platform/catalogue-publication.service';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  WebhookEventTypeDecisionDto,
  WebhookEventTypeKeyDto,
  WebhookEventTypeSourceDto,
} from './webhook-event-type-catalogue.dto';

import type { SourceRow } from './webhook-event-type-source-row';

const FAMILY = 'webhook_event_types' as const;

@Injectable()
export class WebhookEventTypeCatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly publications: CataloguePublicationService,
  ) {}

  async stage(actorId: string, dto: WebhookEventTypeSourceDto) {
    checkWebhookText(dto);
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
    checkWebhookText(dto);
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
    checkWebhookText(dto);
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
      schema_version: shownConnectorText(row.schema_version),
      payload_contract_ref: shownConnectorText(row.payload_contract_ref),
      allowed_fields: shownConnectorText(row.allowed_fields),
      data_classes: shownConnectorText(row.data_classes),
      max_payload_bytes: row.max_payload_bytes,
      state: published ? 'published' : (decision ?? 'draft'),
      drafted_by_me: author_id === actorId,
    }));
    return { pagination: 'LIVE_KEYSET' as const, items, next_cursor };
  }

  async withdraw(actor: string, event_type: string, reason?: string) {
    requireConnectorText(reason);
    return this.prisma.$transaction((tx) =>
      withdrawType(tx, actor, event_type, reason),
    );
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
      schema_version: shownConnectorText(row.schema_version),
      payload_contract_ref: shownConnectorText(row.payload_contract_ref),
      data_classes: shownConnectorText(row.data_classes),
      approved: row.approved_at !== null && !row.withdrawn_at,
      version: row.withdrawn_at ? 2 : 1,
      state: row.withdrawn_at
        ? 'withdrawn'
        : row.withdrawal_requested_by
          ? 'requested'
          : row.approved_at
            ? 'published'
            : 'unapproved',
      withdrawal_reason: shownConnectorText(row.withdrawal_reason),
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
