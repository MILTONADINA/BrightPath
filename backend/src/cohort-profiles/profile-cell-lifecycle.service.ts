import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  intentDigest,
  keysetPage,
  recordNotFound,
  replayed,
  staleVersion,
} from '../approver-grants/named-lifecycle.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { writeControlAudit } from './control-plane-audit.helper';
import type {
  ProfileCellDraftDto,
  ProfileCellInputDto,
  ProfileCellPageQueryDto,
} from './dto/profile-cell-lifecycle.dto';

const PAGE = 100;

const draftView = (row: Prisma.profile_cell_draftsGetPayload<object>) => ({
  id: row.id,
  profile_key: row.profile_key,
  base_version: row.base_version,
  cells: row.cells as unknown as ProfileCellInputDto[],
  drafted_by: row.drafted_by,
  created_at: row.created_at.toISOString(),
});

const publicationView = (
  row: Prisma.profile_cell_publicationsGetPayload<object>,
) => ({
  profile_key: row.profile_key,
  profile_version: row.profile_version,
  draft_id: row.draft_id,
  published_by: row.published_by,
  created_at: row.created_at.toISOString(),
});

/**
 * J124: a platform operator drafts a whole profile version, a different one
 * publishes it. Control-plane data; versions are never rewritten.
 */
@Injectable()
export class ProfileCellLifecycleService {
  constructor(private readonly prisma: PrismaService) {}

  async draft(actorId: string, dto: ProfileCellDraftDto) {
    const cells = dto.cells.map((c) => ({ ...c }));
    const keys = new Set(cells.map((c) => `${c.dimension}\n${c.subject}`));
    if (keys.size !== cells.length)
      throw new DomainException(
        ErrorCode.STALE_VERSION,
        'A version names each dimension and subject once.',
      );
    const digest = intentDigest('draft', {
      profile_key: dto.profile_key,
      cells: JSON.stringify(cells),
    });
    return this.prisma.$transaction(async (tx) => {
      const prior = replayed(
        await tx.profile_cell_drafts.findFirst({
          where: { drafted_by: actorId, intent_id: dto.intent_id },
        }),
        digest,
      );
      if (prior) return draftView(prior);
      const row = await tx.profile_cell_drafts.create({
        data: {
          profile_key: dto.profile_key,
          base_version: await this.head(tx, dto.profile_key),
          cells: cells as unknown as Prisma.InputJsonValue,
          drafted_by: actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await this.audit(tx, 'profile.cells.drafted', row.id, actorId);
      return draftView(row);
    });
  }

  async publish(actorId: string, draftId: string, intentId: string) {
    const digest = intentDigest('publish', { draftId, intentId });
    try {
      return await this.prisma.$transaction(async (tx) => {
        const prior = replayed(
          await tx.profile_cell_publications.findFirst({
            where: { published_by: actorId, intent_id: intentId },
          }),
          digest,
        );
        if (prior) return publicationView(prior);
        const draft = await tx.profile_cell_drafts.findUnique({
          where: { id: draftId },
        });
        if (!draft) throw recordNotFound();
        if (draft.drafted_by === actorId)
          throw new DomainException(
            ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
            'The drafter cannot publish the same version.',
          );
        const head = await this.head(tx, draft.profile_key);
        if (head !== draft.base_version) throw staleVersion();
        const version = head + 1;
        const cells = draft.cells as unknown as ProfileCellInputDto[];
        await tx.profile_cells.createMany({
          data: cells.map((c) => ({
            profile_key: draft.profile_key,
            profile_version: version,
            dimension: c.dimension,
            subject: c.subject,
            label: c.label,
            status: c.status,
            evidence_ref: c.evidence_ref ?? null,
            owner: c.owner ?? null,
          })),
        });
        const row = await tx.profile_cell_publications.create({
          data: {
            profile_key: draft.profile_key,
            profile_version: version,
            draft_id: draft.id,
            drafted_by: draft.drafted_by,
            published_by: actorId,
            intent_id: intentId,
            request_digest: digest,
          },
        });
        await this.audit(tx, 'profile.cells.published', row.id, actorId);
        return publicationView(row);
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw staleVersion();
      throw error;
    }
  }

  async listDrafts(query: ProfileCellPageQueryDto) {
    const rows = await this.prisma.profile_cell_drafts.findMany({
      where: {
        profile_key: query.profile_key,
        ...(query.after ? { id: { gt: query.after } } : {}),
      },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    });
    const page = keysetPage(rows, PAGE);
    return { data: page.data.map(draftView), meta: page.meta };
  }

  /** Cells of every version of the profile, keyset by id. */
  async list(query: ProfileCellPageQueryDto) {
    const rows = await this.prisma.profile_cells.findMany({
      where: {
        profile_key: query.profile_key,
        ...(query.after ? { id: { gt: query.after } } : {}),
      },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    });
    return keysetPage(rows, PAGE);
  }

  private async head(tx: Prisma.TransactionClient, profileKey: string) {
    const latest = await tx.profile_cells.findFirst({
      where: { profile_key: profileKey },
      select: { profile_version: true },
      orderBy: { profile_version: 'desc' },
    });
    return latest?.profile_version ?? 0;
  }

  private audit(
    tx: Prisma.TransactionClient,
    action: string,
    id: string,
    actorId: string,
  ) {
    return writeControlAudit(tx, {
      action,
      resource_type: 'profile_cells',
      resource_id: id,
      outcome_code: 'OK',
      actor_id: actorId,
    });
  }
}
