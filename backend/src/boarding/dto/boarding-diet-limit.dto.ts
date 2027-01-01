import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** One line: runs of white space become one space and the ends are trimmed. */
function oneLine({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value;
}

/**
 * Feature 06 FR-014 DL-1: a guardian's own words for what the learner must not
 * be served. It carries no clinical field, and the school is derived from the
 * learner, never from the caller.
 */
export class DeclareDietLimitDto {
  @ApiProperty({
    description: 'Client-generated idempotency key for this declaration',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Learner the limit is declared for',
    format: 'uuid',
  })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ description: 'The diet limit, one line', maxLength: 100 })
  @Transform(oneLine)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @Matches(/^\P{Cc}*$/u, {
    message: 'diet_limit must not contain control characters',
  })
  diet_limit!: string;
}

/** DL-3: a withdrawal is replayed by its own intent. */
export class WithdrawDietLimitDto {
  @ApiProperty({
    description: 'Client-generated idempotency key for this withdrawal',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

/** Query for the guardian read: one learner, keyset cursor, at most 100. */
export class ListDietLimitsQueryDto {
  @ApiProperty({
    description: 'Learner whose declared diet limits are read',
    format: 'uuid',
  })
  @IsUUID()
  learner_id!: string;

  @ApiPropertyOptional({
    description: 'Page size (1-100, default 100)',
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque keyset cursor from the previous page',
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  after?: string;
}

/** `dietLimitView` of boarding-diet-limit.helper.ts. No principal ids. */
export class DietLimitView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) learner_id!: string;
  @ApiProperty({ type: String }) diet_limit!: string;
  @ApiProperty({ type: String, format: 'date-time' }) declared_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  withdrawn_at!: string | null;
  @ApiProperty({ type: Boolean }) declared_by_me!: boolean;
}

/** `listDietLimits`: a keyset page, newest declaration first. */
export class DietLimitPageView {
  @ApiProperty({ type: [DietLimitView] }) items!: DietLimitView[];
  @ApiProperty({ type: String, enum: ['LIVE_KEYSET'] }) pagination!: string;
  @ApiProperty({ type: 'integer' }) total!: number;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Send as after for the next page; null on the last page',
  })
  next_cursor!: string | null;
}

/** Query for the guardian's own learners, a keyset page. */
export class ListDietLearnersQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 25, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(25)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class DietLearnerView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class DietLearnerPageMetaView {
  @ApiProperty()
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  nextCursor!: string | null;
}

export class DietLearnerPageView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  paging_mode!: 'LIVE_KEYSET';

  @ApiProperty({ type: [DietLearnerView] })
  data!: DietLearnerView[];

  @ApiProperty({ type: DietLearnerPageMetaView })
  meta!: DietLearnerPageMetaView;
}
