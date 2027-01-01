import { ConflictException } from '@nestjs/common';
import { UniversityTertiaryAcademicPeriodVersionView } from './dto/university-tertiary-response.dto';
import { ApiProperty } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import type { Prisma, tertiary_period_drafts } from '@prisma/client';
import { isDeepStrictEqual } from 'node:util';
import { CreateAcademicPeriodVersionDto } from './dto/tertiary-academic-period.dto';
import { school } from './period-publication.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { appendAcademicPeriodVersion } from '../academic/tertiary-registration.helper';
import {
  periodInputOf,
  periodRefusalError,
  toPeriodVersion,
} from './university-academic-period.helper';

export class PeriodDraftView {
  @ApiProperty() intent_id!: string;
  @ApiProperty() period_key!: string;
  @ApiProperty() created_at!: string;
  @ApiProperty() payload!: CreateAcademicPeriodVersionDto;
}

export class PeriodDraftPage {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [PeriodDraftView], maxItems: 100 })
  items!: PeriodDraftView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class PeriodHistoryPage {
  @ApiProperty({ enum: ['STATIC_BOUNDED'] }) pagination!: 'STATIC_BOUNDED';
  @ApiProperty({
    type: [UniversityTertiaryAcademicPeriodVersionView],
    maxItems: 100,
  })
  items!: UniversityTertiaryAcademicPeriodVersionView[];
}

export function draftView(row: tertiary_period_drafts): PeriodDraftView {
  const stored: unknown = JSON.parse(row.payload);
  return {
    intent_id: row.intent_id,
    period_key: row.period_key,
    created_at: row.created_at.toISOString(),
    payload: plainToInstance(CreateAcademicPeriodVersionDto, stored),
  };
}

export async function saveDraft(
  tx: Prisma.TransactionClient,
  ctx: UniversityAuthorizationContext,
  dto: CreateAcademicPeriodVersionDto,
) {
  const scope = school(ctx, dto.organization_id);
  const where = { ...scope, intent_id: dto.intent_id };
  const payload = JSON.stringify(dto);
  const prior = await tx.tertiary_period_drafts.findFirst({ where });
  if (prior) {
    if (
      prior.author_id !== ctx.userId ||
      !isDeepStrictEqual(JSON.parse(payload), JSON.parse(prior.payload))
    )
      throw new ConflictException('Draft intent already used.');
    return draftView(prior);
  }
  const last = await tx.tertiary_academic_period_versions.findFirst({
    where: { ...scope, period_key: dto.period_key },
    orderBy: { version: 'desc' },
  });
  if ((last?.version ?? 0) !== dto.base_version)
    throw new ConflictException('Refresh the period before drafting.');
  const checked = appendAcademicPeriodVersion(
    last ? [toPeriodVersion(last)] : [],
    periodInputOf(dto),
  );
  if (!checked.ok) throw periodRefusalError(checked.reason);
  return draftView(
    await tx.tertiary_period_drafts.create({
      data: {
        ...where,
        period_key: dto.period_key,
        author_id: ctx.userId,
        published: false,
        payload,
      },
    }),
  );
}
