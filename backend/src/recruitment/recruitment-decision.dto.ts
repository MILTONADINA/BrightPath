import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;

/**
 * Record one human decision on an application (FR-016). The reviewer states the
 * exact application version, criteria revision and evidence digest they reviewed;
 * a changed version or digest is refused as stale (FR-017).
 */
export class RecordRecruitmentDecisionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same decision.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'The application version reviewed.',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  application_version!: number;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'The published requisition revision whose criteria were used.',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  criteria_revision!: number;

  @ApiProperty({
    pattern: '^[0-9a-f]{64}$',
    description: 'SHA-256 of the application evidence the reviewer saw.',
  })
  @Matches(SHA256_HEX_PATTERN)
  evidence_digest!: string;

  @ApiProperty({ enum: ['proceed', 'decline'] })
  @IsIn(['proceed', 'decline'])
  outcome!: 'proceed' | 'decline';

  @ApiProperty({
    type: [String],
    description: 'Source-linked reasons; at least one.',
  })
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 500, { each: true })
  reasons!: string[];
}
