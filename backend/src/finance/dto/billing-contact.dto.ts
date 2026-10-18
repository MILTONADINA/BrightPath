import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsEmail,
  MaxLength,
} from 'class-validator';

/** Billing contact for an organization (email/phone are persisted on the org). */
export class BillingContactDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  // INV-CONTRACT-007: this patches organizations.phone VARCHAR(20), so the DTO
  // must reject an overlong contact before the whole organization update fails.
  @MaxLength(20)
  phone?: string;
}
