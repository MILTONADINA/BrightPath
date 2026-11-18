import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** FR-011 / US-60.4: one reasoned decision for one allegation of a hearing. */
export class RecordAllegationDecisionDto {
  @ApiProperty({
    description: 'Client-generated intent id; a replay yields one decision',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: "The allegation of this hearing's incident",
    format: 'uuid',
  })
  @IsUUID()
  allegation_id!: string;

  @ApiProperty({ enum: ['substantiated', 'not_substantiated', 'dismissed'] })
  @IsIn(['substantiated', 'not_substantiated', 'dismissed'])
  decision!: 'substantiated' | 'not_substantiated' | 'dismissed';

  @ApiProperty({
    description: 'Reasons for this allegation decision',
    maxLength: 2000,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reasons!: string;

  @ApiProperty({
    description:
      'Whether the approved proof standard is met for this allegation',
  })
  @IsBoolean()
  proof_standard_met!: boolean;

  @ApiPropertyOptional({
    description: 'A recorded dissenting view, if any',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  dissent?: string;
}
