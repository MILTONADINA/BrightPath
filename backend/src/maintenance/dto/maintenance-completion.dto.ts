import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { IsExactMoney } from '../../common/exact-money.decorator';

/** FR-015: cost is an exact decimal string with a canonical ISO-4217 code. */
const ISO_4217 = /^[A-Z]{3}$/;

export class CompletionCostDto {
  @ApiProperty({ example: '125.50', description: 'Exact decimal, 2 places' })
  @IsExactMoney({ min: '0', max: '10000000' })
  amount!: string;

  @ApiProperty({ example: 'ZAR', description: 'ISO-4217 currency code' })
  @IsString()
  @Matches(ISO_4217, { message: 'currency must be ISO-4217' })
  currency!: string;
}

/** FR-015: a quantity is an exact decimal string with an explicit unit. */
const DECIMAL_QUANTITY = /^-?\d{1,12}(\.\d{1,6})?$/;

/** FR-006: one part used in the work, with its quantity and unit. */
export class MaintenanceCompletionPartDto {
  @ApiProperty({ example: 'Hinge 90mm', maxLength: 120 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  part!: string;

  @ApiPropertyOptional({ example: 'PRT-0042', maxLength: 120, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  partRef?: string;

  @ApiProperty({ example: '2', description: 'Exact decimal string' })
  @IsString()
  @Matches(DECIMAL_QUANTITY, { message: 'quantity must be an exact decimal' })
  quantity!: string;

  @ApiProperty({ example: 'each', maxLength: 20 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  unit!: string;
}

/** FR-006: one meter reading taken during the work, with its unit. */
export class MaintenanceMeterReadingDto {
  @ApiProperty({ example: 'run-hours', maxLength: 120 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  meter!: string;

  @ApiProperty({ example: '1520.5', description: 'Exact decimal string' })
  @IsString()
  @Matches(DECIMAL_QUANTITY, { message: 'value must be an exact decimal' })
  value!: string;

  @ApiProperty({ example: 'h', maxLength: 20 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  unit!: string;
}

/** FR-006: structured parts and meter findings (stored as a jsonb object). */
export class MaintenanceCompletionFindingsDto {
  @ApiProperty({ type: [MaintenanceCompletionPartDto], maxItems: 50 })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => MaintenanceCompletionPartDto)
  parts!: MaintenanceCompletionPartDto[];

  @ApiProperty({ type: [MaintenanceMeterReadingDto], maxItems: 50 })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => MaintenanceMeterReadingDto)
  meterReadings!: MaintenanceMeterReadingDto[];
}

/**
 * FR-006 (BP-BLUEPRINT-0752-001): a completion binds the work-order version it
 * was made against, the performer, the instant, cost and finance reference, the
 * inspection and the next-due rule. The acceptor is the authenticated caller.
 */
export class CompleteWorkOrderDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Stable operation id (idempotency)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    example: 3,
    description: 'Work-order version completed against',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  workOrderVersion!: number;

  @ApiProperty({
    format: 'uuid',
    description: 'Authorized performer (profile id)',
  })
  @CanonicalUuid()
  @IsUUID()
  performerRef!: string;

  @ApiProperty({
    example: '2026-11-10T08:30:00Z',
    description: 'Instant of the work',
  })
  @IsDateString()
  performedAt!: string;

  @ApiPropertyOptional({
    description: 'Parts and meter findings',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  findings?: string;

  @ApiPropertyOptional({
    type: MaintenanceCompletionFindingsDto,
    nullable: true,
    description: 'Structured parts and meter findings, each with its unit',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => MaintenanceCompletionFindingsDto)
  findingsDetail?: MaintenanceCompletionFindingsDto;

  @ApiProperty({ type: CompletionCostDto })
  @ValidateNested()
  @Type(() => CompletionCostDto)
  cost!: CompletionCostDto;

  @ApiProperty({ example: 'FIN-2026-0042', description: 'Finance reference' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  financeRef!: string;

  @ApiProperty({
    example: 'INSP-2026-0107',
    description: 'Inspection reference',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  inspectionRef!: string;

  @ApiProperty({
    description: 'Whether the independent inspector accepted the work',
  })
  @IsBoolean()
  inspectionAccepted!: boolean;

  @ApiProperty({ example: 'annual', description: 'Next-due rule' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nextDueRule!: string;
}
