import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/** Compose a new communication draft. */
export class CreateDraftDto {
  @ApiProperty({ example: 'email' })
  @IsString()
  @MaxLength(50)
  type!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  subject?: string;

  @ApiProperty()
  @IsString()
  @MaxLength(20000)
  body!: string;
}

export enum RecipientType {
  STUDENT = 'student',
  PARENT = 'parent',
  STAFF = 'staff',
}

export class RecipientItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  recipient_id!: string;

  @ApiProperty({ enum: RecipientType })
  @IsEnum(RecipientType)
  recipient_type!: RecipientType;
}

/** Attach recipients to a draft. */
export class AddRecipientsDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  communicationId!: string;

  @ApiProperty({ type: [RecipientItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RecipientItemDto)
  recipients!: RecipientItemDto[];
}
