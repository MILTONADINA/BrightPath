import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

/**
 * Create a clinical-service obligation. There is no field for diagnosis, treatment
 * or any clinical text: finance receives only the minimum financial fields
 * (BP-HEALTH-BILLING-001). Amount is a decimal string, never a float; zero is refused.
 */
export class CreateClinicalObligationDto {
  @ApiProperty({ format: 'uuid', description: 'Learner UUID' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Completed clinic encounter for this learner',
  })
  @IsUUID()
  encounter_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Client intent id for replay' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maxLength: 64,
    description: 'Approved clinical service item reference',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  service_item_ref!: string;

  @ApiProperty({ example: 'XOF', description: 'ISO 4217 currency code' })
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency_code!: string;

  @ApiProperty({
    example: '1500.00',
    description: 'Positive amount, up to two decimals',
  })
  @IsString()
  @Matches(/^(?!0+(\.0{1,2})?$)\d{1,10}(\.\d{1,2})?$/)
  amount!: string;

  @ApiProperty({ maxLength: 64, description: 'Payer reference (registry)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  payer_ref!: string;
}
