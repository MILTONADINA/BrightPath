import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator';
import {
  EXIT_CUSTODY_ITEM_KINDS,
  type ExitCustodyItemKind,
} from '../employment-exit-custody.rules';

/** Open one exit custody work item for an effective exit (feature-16 US-16.6). */
export class CreateExitCustodyItemDto {
  @ApiProperty({
    description: 'Client-generated intent id; a replay returns the same item',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    enum: EXIT_CUSTODY_ITEM_KINDS,
    description:
      'One work item kind. Disputed debt and missing asset are records and never hold wages.',
  })
  @IsIn(EXIT_CUSTODY_ITEM_KINDS)
  item_kind!: ExitCustodyItemKind;

  @ApiPropertyOptional({
    description:
      'Opaque reference to the custody record. Evidence text is never accepted.',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  evidence_ref?: string;
}
