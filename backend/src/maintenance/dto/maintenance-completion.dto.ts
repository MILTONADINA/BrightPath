import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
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
    example: 3,
    description: 'Work-order version completed against',
  })
  @IsInt()
  @Min(1)
  workOrderVersion!: number;

  @ApiProperty({
    format: 'uuid',
    description: 'Authorized performer (profile id)',
  })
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
