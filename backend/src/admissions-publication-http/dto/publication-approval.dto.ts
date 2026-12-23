import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

/** The canonical instant the publication provenance validator accepts. */
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export class EvidenceProvenanceDto {
  @ApiProperty({ maxLength: 240 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  reference!: string;

  @ApiProperty({ maxLength: 240 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  source_ref!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  recorded_by!: string;

  @ApiProperty({ format: 'date-time' })
  @Matches(INSTANT)
  recorded_at!: string;
}

/** An author's own intent; the values come from the family's DTO. */
export class RecordIntentDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  intent_id!: string;
}

/**
 * What a named approver signs (feature 04 FR-022). No tenant, school, signer or
 * author field exists: the school is the path's, the person the session's.
 */
export class PublicationApprovalDto extends RecordIntentDto {
  @ApiProperty({ minimum: 0, maximum: 2147483646, type: 'integer' })
  @IsInt()
  @Min(0)
  @Max(2147483646)
  base_version!: number;

  @ApiProperty({
    format: 'uuid',
    description: "The caller's own naming grant, from GET records",
  })
  @IsUUID()
  grant_id!: string;

  @ApiProperty({ maxLength: 240 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  signoff_ref!: string;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;

  @ApiProperty({ format: 'date-time' })
  @Matches(INSTANT)
  effective_from!: string;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  @ValidateIf((dto: { effective_to?: unknown }) => dto.effective_to !== null)
  @Matches(INSTANT)
  effective_to!: string | null;

  @ApiProperty({ type: () => [EvidenceProvenanceDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => EvidenceProvenanceDto)
  evidence_provenance!: EvidenceProvenanceDto[];
}
