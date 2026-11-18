import { IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * FR-013 / US-60.6: a forward restoration action after an overturned appeal
 * decision. The restoration records what was restored; it never rewrites the
 * finding, hearing, sanction or academic or financial history.
 */
export class RecordRestorationDto {
  @ApiProperty({ description: 'Client-generated intent id', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'What was restored and why',
    maxLength: 2000,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reasons!: string;
}
