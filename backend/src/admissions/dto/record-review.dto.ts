import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/** Review states a reviewer may record. Later rows own the decision states. */
export const REVIEW_STATES = ['IN_REVIEW', 'READY_FOR_DECISION'] as const;

/**
 * BP-APPLICATION-REVIEW-001 body. `conflict_declaration` must be false: a
 * reviewer who declares a conflict is refused (403) and no review is recorded.
 * `source_versions` names the evidence and policy versions the review read, so
 * the review stays tied to the inputs it saw.
 */
export class RecordReviewDto {
  @ApiProperty({
    maxLength: 120,
    description: 'Client-generated stable intent identifier for replay',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: REVIEW_STATES })
  @IsIn(REVIEW_STATES)
  state!: (typeof REVIEW_STATES)[number];

  @ApiProperty({
    description: 'Evidence and policy versions the review read',
    type: 'object',
    additionalProperties: true,
  })
  @IsObject()
  source_versions!: Record<string, string | number | boolean>;

  @ApiProperty({
    description: 'True when the reviewer has a declared conflict (refused)',
  })
  @IsBoolean()
  conflict_declaration!: boolean;
}
