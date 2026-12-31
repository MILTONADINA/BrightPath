import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type {
  FeatureDraftDto,
  FeatureQueryDto,
  FeatureVersionDto,
  FeatureVersionPageDto,
} from './dto/feature-catalogue.dto';

/** One row per draft, with its publication when a second operator made one. */
const versions = Prisma.sql`
  SELECT d.id, d.feature_key AS key, d.version, d.action, d.name, d.description,
    d.kind, d.reason, d.drafted_by, d.drafted_at, p.published_by, p.published_at
  FROM public.plan_feature_versions d
  LEFT JOIN public.plan_feature_versions p ON p.state = 'PUBLISHED'
    AND p.feature_key = d.feature_key AND p.version = d.version
  WHERE d.state = 'DRAFT'`;

/** Feature 36 J111: writes go through the two database functions only. */
@Injectable()
export class FeatureCatalogueService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    actor: string,
    query: FeatureQueryDto,
  ): Promise<FeatureVersionPageDto> {
    const limit = Math.min(query.limit ?? 25, 100);
    const cursor = query.cursor ?? null;
    const items = await this.prisma.$queryRaw<FeatureVersionDto[]>(Prisma.sql`
      ${versions} AND (${cursor}::uuid IS NULL OR d.id > ${cursor}::uuid)
      ORDER BY d.id LIMIT ${limit + 1}`);
    const more = items.length > limit;
    if (more) items.pop();
    return {
      operator_id: actor,
      items,
      next_cursor: more ? items[limit - 1].id : null,
      pagination: 'LIVE_KEYSET',
    };
  }

  async draft(actor: string, input: FeatureDraftDto) {
    return this.write(Prisma.sql`SELECT public.plan_feature_draft(
      ${actor}::uuid, ${input.intent_id}, ${input.action}, ${input.key},
      ${input.name ?? null}, ${input.description ?? null},
      ${input.kind ?? null}, ${input.reason}) AS id`);
  }

  async publish(actor: string, draftId: string, intent: string) {
    const draft = await this.load(this.prisma, draftId);
    if (draft.drafted_by === actor.toLowerCase()) {
      throw new ForbiddenException('SAAS.FEATURE.SECOND_OPERATOR_REQUIRED');
    }
    return this.write(
      Prisma.sql`SELECT public.plan_feature_publish(
        ${actor}::uuid, ${intent}, ${draftId}::uuid) AS id`,
      draftId,
    );
  }

  /** A draft answers with its own row; a publication with the draft it names. */
  private write(statement: Prisma.Sql, draftId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const [result] = await tx.$queryRaw<{ id: string | null }[]>(statement);
      if (!result?.id) throw new ConflictException('SAAS.FEATURE.CONFLICT');
      return this.load(tx, draftId ?? result.id);
    });
  }

  private async load(
    db: Pick<Prisma.TransactionClient, '$queryRaw'>,
    id: string,
  ) {
    const [row] = await db.$queryRaw<FeatureVersionDto[]>(
      Prisma.sql`${versions} AND d.id = ${id}::uuid`,
    );
    if (!row) throw new NotFoundException('SAAS.FEATURE.NOT_FOUND');
    return row;
  }
}
