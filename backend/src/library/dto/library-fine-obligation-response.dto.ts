import { ApiProperty } from '@nestjs/swagger';
import { LibraryFineResponseDto } from './library-money-response.dto';

/** FR-009: the exact-money obligation fact bound to an assessed fine. */
export class LibraryFineObligationDto {
  @ApiProperty({
    type: String,
    pattern: '^[1-9]\\d*$',
    description:
      'Exact integer minor units (two decimal places, as the finance ledger); a string, never a JSON number',
  })
  amount_minor!: string;

  @ApiProperty({
    description: 'ISO 4217 currency; one currency per amount',
    minLength: 3,
    maxLength: 3,
  })
  currency!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Approved fine policy version the amount is bound to',
  })
  policy_version_id!: string;
}

export class LibraryFineAssessedResponseDto extends LibraryFineResponseDto {
  @ApiProperty({ type: LibraryFineObligationDto, nullable: true })
  obligation!: LibraryFineObligationDto | null;
}
