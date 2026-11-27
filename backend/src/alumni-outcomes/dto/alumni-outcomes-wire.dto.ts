import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';

/**
 * FR-008 / FR-009 wire initiation. Accepted at the transport layer only so an
 * unknown country, account or currency answers the typed
 * ALUMNI.WIRE.PREREQUISITE_MISSING denial with its reasons.
 */
export class AlumniOutcomesInitiateWireDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'One intent per wire attempt' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 8, description: 'ISO 3166-1 alpha-2' })
  @IsString()
  @Length(1, 8)
  country_code!: string;

  @ApiProperty({ maxLength: 8, description: 'ISO 4217 code' })
  @IsString()
  @Length(1, 8)
  currency!: string;

  @ApiProperty({ maxLength: 200, description: 'Destination account reference' })
  @IsString()
  @Length(1, 200)
  account_ref!: string;

  @ApiProperty({
    description:
      'Exact amount in minor units of the single currency (integer string)',
    example: '150000',
  })
  @Matches(/^[1-9][0-9]{0,17}$/)
  amount_minor!: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Anything offered as authority; chapter or location consent is refused',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  authority_basis?: string[];
}

export class AlumniOutcomesWireReconcileQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}
