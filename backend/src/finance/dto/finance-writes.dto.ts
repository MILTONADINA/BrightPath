import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsNumber,
  IsBoolean,
  IsUUID,
  IsDateString,
  Min,
  MaxLength,
} from 'class-validator';

/** Create a fee profile (tenant derived from the JWT, not the body). */
export class CreateFeeProfileDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  name!: string;

  @ApiProperty({ example: 15000 })
  @IsNumber()
  @Min(0)
  amount!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_mandatory?: boolean;

  @ApiPropertyOptional({ description: 'School/organization id' })
  @IsOptional()
  @IsUUID()
  school_id?: string;
}

/** Generate a subscription invoice for a tenant (platform admin). */
export class CreateTenantInvoiceDto {
  @ApiProperty({ example: 100 })
  @IsNumber()
  @Min(0)
  amount!: number;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(500)
  description!: string;

  @ApiProperty({ example: '2026-07-15' })
  @IsNotEmpty()
  @IsDateString()
  due_date!: string;
}
