import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../../audit/audit.service';
import { refuse, type QueueActor } from '../../grades/request-queue/actor';
import { PrismaService } from '../../prisma/prisma.service';
import { requireFields } from './access';
import type {
  CustomReportRunDto,
  CustomReportViewDto,
  SaveCustomReportDto,
} from './dto';
import { DEFINITION_SELECT } from './read.service';
import { datasetRows } from './rows';

/** Saving a definition and running one. A run is audited before it answers. */
@Injectable()
export class CustomReportWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async save(
    actor: QueueActor,
    dto: SaveCustomReportDto,
  ): Promise<CustomReportViewDto> {
    const name = dto.name.trim();
    const status_filter = dto.status_filter ?? null;
    return this.prisma.$transaction(async (tx) => {
      // One intent at a time; the grants are read after the wait.
      await tx.$queryRaw(
        Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${`custom-report:${actor.tenantId}:${dto.intent_id}`}, 0))::text`,
      );
      await requireFields(tx, actor, dto.dataset, dto.fields);
      const stored = await tx.custom_report_definitions.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
        select: {
          ...DEFINITION_SELECT,
          organization_id: true,
          author_id: true,
        },
      });
      if (stored) {
        const { organization_id, author_id, ...view } = stored;
        if (
          organization_id !== actor.organizationId ||
          author_id !== actor.actorId ||
          view.name !== name ||
          view.dataset !== dto.dataset ||
          view.status_filter !== status_filter ||
          view.fields.join() !== dto.fields.join()
        )
          throw Object.assign(
            new ConflictException({
              code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
              message: 'This intent was used for another change.',
            }),
            { provenNoEffect: true },
          );
        return view;
      }
      if (status_filter && dto.dataset !== 'transcript_requests')
        throw refuse('This dataset has no status filter.');
      const saved = await tx.custom_report_definitions.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: actor.organizationId,
          author_id: actor.actorId,
          intent_id: dto.intent_id,
          name,
          dataset: dto.dataset,
          fields: dto.fields,
          status_filter,
        },
        select: DEFINITION_SELECT,
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'CREATE',
          resourceType: 'CustomReportDefinition',
          resourceId: saved.id,
          changes: { dataset: dto.dataset, fields: dto.fields },
        },
        { tx },
      );
      return saved;
    });
  }

  /** The reader's grants at this moment decide, not those at saving. */
  async run(
    actor: QueueActor,
    id: string,
    limit = 50,
    cursor?: string,
  ): Promise<CustomReportRunDto> {
    return this.prisma.$transaction(async (tx) => {
      const definition = await tx.custom_report_definitions.findFirst({
        where: {
          id,
          tenant_id: actor.tenantId,
          organization_id: actor.organizationId,
          author_id: actor.actorId,
        },
        select: DEFINITION_SELECT,
      });
      if (!definition) throw refuse('This report is not available here.');
      const fields = await requireFields(
        tx,
        actor,
        definition.dataset,
        definition.fields,
      );
      const rows = await datasetRows(tx, actor, definition, limit + 1, cursor);
      const page = rows.slice(0, limit);
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'READ',
          resourceType: 'CustomReportDefinition',
          resourceId: id,
          changes: { fields: definition.fields, rows: page.length },
        },
        { tx },
      );
      return {
        columns: fields.map((f) => f.label),
        rows: page.map((row) => ({
          id: row.id,
          values: fields.map((f) => row.values.get(f.key) ?? ''),
        })),
        next_cursor: rows.length > limit ? page[page.length - 1].id : null,
      };
    });
  }
}
