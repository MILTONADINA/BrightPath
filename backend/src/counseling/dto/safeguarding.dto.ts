import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/** Placing a restricted safeguarding hold (FR-005). */
export class PlaceHoldDto {
  @ApiProperty({ maxLength: 80, example: 'child_protection' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{0,79}$/)
  purpose!: string;

  @ApiProperty({
    maxLength: 120,
    description: 'Reference to the retention authority that governs the hold',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  retention_authority_ref!: string;

  @ApiPropertyOptional({
    default: false,
    description:
      'A legal hold blocks release. The spec names the hold but not who sets it; see PR notes.',
  })
  @IsOptional()
  @IsBoolean()
  legal_hold?: boolean;

  @ApiProperty({ format: 'uuid', description: 'Placement intent' })
  @IsUUID()
  intent_id!: string;
}

/** Releasing a hold requires the authority that releases it. */
export class ReleaseHoldDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  authority_ref!: string;
}

export class HoldDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  purpose!: string;

  @ApiProperty()
  retention_authority_ref!: string;

  @ApiProperty()
  legal_hold!: boolean;

  @ApiProperty({ enum: ['ACTIVE', 'RELEASED', 'EXPIRED'] })
  state!: string;

  @ApiProperty({ format: 'date-time' })
  placed_at!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  released_at!: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      'Expiry from an approved retention value. Null while no published counseling policy version supplies retention (FR-005); a legal hold blocks expiry.',
  })
  expires_at!: string | null;
}

export class HoldPageDto {
  @ApiProperty({ type: [HoldDto] })
  items!: HoldDto[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}

export class HoldPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 25;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Last hold id from the prior page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}
