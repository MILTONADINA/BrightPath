import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** INV-AUTHZ-033 — one bounded page of the selected profile's operations. */
export class ReleaseDiscoveryQueryDto {
  @ApiPropertyOptional({
    type: 'integer',
    default: 100,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  // Digits only: parseInt would read `5abc` as 5 and `1e1`/` 5` loosely.
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' && /^[0-9]+$/.test(value) ? Number(value) : value,
  )
  limit = 100;

  @ApiPropertyOptional({
    description: 'Opaque cursor returned as meta.nextCursor',
    maxLength: 256,
    pattern: '^[A-Za-z0-9_-]+$',
  })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  @Matches(/^[A-Za-z0-9_-]+$/)
  cursor?: string;
}

export class ReleaseDiscoveryOperationDto {
  @ApiProperty({ example: 'http.AttendanceController.markAttendance' })
  catalogueOperationId!: string;

  @ApiProperty({ enum: ['HTTP_ROUTE', 'SCHEDULE'] })
  kind!: 'HTTP_ROUTE' | 'SCHEDULE';
}

export class ReleaseDiscoveryDataDto {
  @ApiProperty({ enum: ['PROFILE_SELECTED', 'NO_PROFILE_SELECTED'] })
  state!: 'PROFILE_SELECTED' | 'NO_PROFILE_SELECTED';

  @ApiProperty({
    enum: ['UX_HINT_ONLY'],
    description:
      'A projection for navigation only; the server gate still decides every call.',
  })
  authority!: 'UX_HINT_ONLY';

  @ApiProperty({ type: String, nullable: true, example: 'sha256:0f3c...' })
  manifestDigest!: string | null;

  @ApiProperty({ type: Number, nullable: true, minimum: 0 })
  generation!: number | null;

  @ApiProperty({
    type: [ReleaseDiscoveryOperationDto],
    nullable: true,
    description: 'Null when no profile is selected; never an empty stand-in.',
  })
  operations!: ReleaseDiscoveryOperationDto[] | null;
}

export class ReleaseDiscoveryMetaDto {
  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class ReleaseDiscoveryResponseDto {
  @ApiProperty({ example: true })
  success!: true;

  @ApiProperty({ type: ReleaseDiscoveryDataDto })
  data!: ReleaseDiscoveryDataDto;

  @ApiProperty({ type: ReleaseDiscoveryMetaDto })
  meta!: ReleaseDiscoveryMetaDto;
}
