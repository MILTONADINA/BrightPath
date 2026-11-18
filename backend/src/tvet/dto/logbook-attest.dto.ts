import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Length, Max, Min } from 'class-validator';

/** POST /tvet/logbook/:id/attest body (feature-92 FR-007). */
export class AttestLogbookEntryDto {
  @ApiProperty({
    maximum: 2147483647,
    description:
      'The entry version the attester read; a stale value is refused with PLACEMENT.ENTRY_VERSION.STALE',
    minimum: 1,
    example: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  entry_version!: number;

  @ApiProperty({
    description:
      'Client intent identity; a retry with the same value returns the stored attestation',
    maxLength: 128,
    example: 'intent-logbook-attest-01',
  })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    description:
      'Attestation component: the attester statement, recorded verbatim with the server digest',
    maxLength: 256,
    example: 'I confirm this entry is accurate',
  })
  @IsString()
  @Length(1, 256)
  signature!: string;
}
