import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ETHICS_SUBJECT_CLASSES } from '../research-ethics-progress.helper';

/** Body for POST /university/research/:id/ethics-approvals (FR-007). */
export class RecordEthicsApprovalDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Subject classes the approval covers (no default scope)',
    enum: ETHICS_SUBJECT_CLASSES,
    isArray: true,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ETHICS_SUBJECT_CLASSES.length)
  @IsIn(ETHICS_SUBJECT_CLASSES as readonly string[], { each: true })
  scope!: string[];

  @ApiPropertyOptional({
    description: 'Sites the approval covers',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  site_ids?: string[];

  @ApiProperty({ description: 'Approval start instant with offset or Z' })
  @IsISO8601({ strict: true })
  valid_from!: string;

  @ApiPropertyOptional({
    description: 'Approval end instant (open if omitted)',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  valid_to?: string;
}

/** Body for POST /university/research/:id/ethics-approvals/:approvalId/revoke. */
export class RevokeEthicsApprovalDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** Body for POST /university/research/:id/collections (research-data collection). */
export class RecordCollectionDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Subject classes this collection touches',
    enum: ETHICS_SUBJECT_CLASSES,
    isArray: true,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ETHICS_SUBJECT_CLASSES.length)
  @IsIn(ETHICS_SUBJECT_CLASSES as readonly string[], { each: true })
  subjects!: string[];

  @ApiPropertyOptional({
    description: 'Sites this collection touches',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  site_ids?: string[];
}
