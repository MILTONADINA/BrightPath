import { IsInt, Matches, Max, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { FILE_MAX_EXPECTED_BYTES } from '../lifecycle/file-lifecycle-policy';

/** FR-009 confirm body: the exact byte contract the client transferred. */
export class DurableProcessConfirmFileDto {
  @ApiProperty({
    description: 'Exact byte length transferred',
    minimum: 1,
    maximum: FILE_MAX_EXPECTED_BYTES,
  })
  @IsInt()
  @Min(1)
  @Max(FILE_MAX_EXPECTED_BYTES)
  bytes!: number;

  @ApiProperty({
    description: 'Lower-case hex SHA-256 of the transferred bytes',
    pattern: '^[a-f0-9]{64}$',
  })
  @Matches(/^[a-f0-9]{64}$/, { message: 'checksum must be a SHA-256 hex digest' })
  checksum!: string;
}

export class DurableProcessConfirmFileResponseDto {
  @ApiProperty({ description: 'File object id', format: 'uuid' })
  file_id!: string;

  @ApiProperty({
    description: 'The only state confirmation can produce',
    enum: ['QUARANTINED'],
  })
  state!: 'QUARANTINED';

  @ApiProperty({
    description: 'True when this call replayed an earlier confirmation',
  })
  replayed!: boolean;
}
