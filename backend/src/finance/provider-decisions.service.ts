import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { providerAccess } from './provider-decisions.guard';
import type {
  ProviderDraftDto,
  ProviderQueryDto,
} from './provider-decisions.dto';

@Injectable()
export class ProviderDecisionsService {
  constructor(private readonly db: PrismaService) {}

  async list(
    req: AuthenticatedRequest,
    { limit = 25, after }: ProviderQueryDto,
  ) {
    const { actor, scope, can_draft, can_publish } = await providerAccess(
      req,
      this.db,
    );
    const found = await this.db.provider_decision_drafts.findMany({
      where: { ...scope, ...(after ? { id: { gt: after } } : {}) },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const rows = found.slice(0, limit);
    const publications = await this.db.provider_decision_publications.findMany({
      where: { ...scope, draft_id: { in: rows.map((row) => row.id) } },
      take: limit,
    });
    const published = new Set(publications.map((row) => row.draft_id));
    const items = rows.map((row) => ({
      id: row.id,
      version: row.version,
      operation: row.operation,
      provider: row.provider,
      product_version: row.product_version,
      country: row.country,
      currency: row.currency,
      environment: row.environment,
      evidence: row.evidence,
      reason: row.reason,
      allowed: row.allowed,
      valid_from: row.valid_from.toISOString(),
      valid_until: row.valid_until.toISOString(),
      drafted_by_me: row.author_id === actor,
      state: published.has(row.id) ? 'published' : 'draft',
    }));
    return {
      items,
      can_draft,
      can_publish,
      next_cursor: found.length > limit ? rows[limit - 1].id : null,
    };
  }

  private async write<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) {
    try {
      return await this.db.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        ['P2002', 'P2034'].includes(error.code)
      )
        throw new ConflictException('Refresh decisions');
      throw error;
    }
  }

  draft(req: AuthenticatedRequest, dto: ProviderDraftDto) {
    return this.write(async (tx) => {
      const { scope, actor, can_draft } = await providerAccess(req, tx);
      if (!can_draft) throw new ForbiddenException();
      const valid_from = new Date(dto.valid_from),
        valid_until = new Date(dto.valid_until);
      if (!(valid_until > valid_from) || valid_until <= new Date())
        throw new BadRequestException('Invalid decision window');
      const data = {
        ...dto,
        ...scope,
        author_id: actor,
        valid_from,
        valid_until,
      };
      const prior = await tx.provider_decision_drafts.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
      });
      if (prior) {
        if (
          !Object.entries(data).every(([k, v]) => {
            const stored = prior[k as keyof typeof prior];
            return v instanceof Date && stored instanceof Date
              ? stored.getTime() === v.getTime()
              : stored === v;
          })
        )
          throw new ConflictException();
        return { id: prior.id, version: prior.version };
      }
      const last = await tx.provider_decision_drafts.findFirst({
        where: { ...scope, operation: dto.operation },
        orderBy: { version: 'desc' },
      });
      return tx.provider_decision_drafts.create({
        data: { ...data, version: (last?.version ?? 0) + 1 },
        select: { id: true, version: true },
      });
    });
  }

  publish(req: AuthenticatedRequest, draft_id: string) {
    return this.write(async (tx) => {
      const { scope, actor, can_publish } = await providerAccess(req, tx);
      if (!can_publish) throw new ForbiddenException();
      const draft = await tx.provider_decision_drafts.findFirst({
        where: { ...scope, id: draft_id },
      });
      if (!draft) throw new NotFoundException();
      if (draft.author_id === actor)
        throw new ForbiddenException('Independent publisher required');
      const receipt = { id: draft.id, version: draft.version };
      const prior = await tx.provider_decision_publications.findFirst({
        where: { ...scope, draft_id },
      });
      if (prior) {
        if (prior.publisher_id !== actor) throw new ConflictException();
        return receipt;
      }
      const latest = await tx.provider_decision_drafts.findFirst({
        where: { ...scope, operation: draft.operation },
        orderBy: { version: 'desc' },
      });
      if (latest?.id !== draft_id || draft.valid_until <= new Date())
        throw new ConflictException('Stale draft');
      await tx.provider_decision_publications.create({
        data: {
          ...scope,
          draft_id,
          author_id: draft.author_id,
          publisher_id: actor,
        },
      });
      return receipt;
    });
  }
}
