import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsBoolean,
  MaxLength,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';

// Swagger previously collapsed this documented PATCH payload into the
// financial controller's undecorated schema, publishing no editable fields.
export class FinanceUpdateFeeStructureDto {
  @ApiPropertyOptional({
    type: String,
    description:
      'Organization UUID; null makes the fee tenant-wide and requires tenant-wide ADMIN authority',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string | null;

  @ApiPropertyOptional({ description: 'Fee structure name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  // R55-sib: `category` IS a real fee_structures column the wired portal
  // EditFeeStructureDialog PATCHes — without it declared, forbidNonWhitelisted
  // 400'd every edit. `description`/`currency` were phantom (no such columns) so
  // they are dropped; the DTO now matches the table 1:1.
  @ApiPropertyOptional({ description: 'Fee category', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  category?: string;

  // F-074: mirror the CREATE counterpart — cap and constrain decimal places so
  // an unbounded / non-finite money value cannot reach fee math.
  @ApiPropertyOptional({
    description: 'Total amount',
    type: String,
    example: '25000.00',
    minimum: 0,
    maximum: 10_000_000,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  amount?: string;

  @ApiPropertyOptional({ description: 'Billing frequency', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  billing_frequency?: string;

  @ApiPropertyOptional({ description: 'Whether the fee is mandatory' })
  @IsOptional()
  @IsBoolean()
  is_mandatory?: boolean;

  @ApiPropertyOptional({ description: 'Academic year ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  academic_year_id?: string;

  @ApiPropertyOptional({ description: 'Grade level ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  grade_level_id?: string;

  @ApiPropertyOptional({ description: 'Whether the structure is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({
    description:
      'Records, once, the fee structure this one replaces (FR-019.a), so it is not billed again',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  replaces_fee_structure_id?: string;

  @ApiPropertyOptional({
    description:
      'Records, once, the fee item this one replaces (FR-019.a); name it or a structure, not both',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  replaces_fee_item_id?: string;
}
