import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsIn,
  IsNotEmptyObject,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { RECOGNITION_AUDIENCE } from '../recognition-definition.helper';

/**
 * Body for POST /recognition/definitions (FR-008). The creator is the verified
 * principal and the scope is the caller's leaf; neither is accepted here. The
 * global ValidationPipe runs with forbidNonWhitelisted, so a tenant id, school
 * id, approver or activation flag such as is_public is rejected outright.
 */
export class CreateRecognitionDefinitionDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  code!: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  @IsNotEmptyObject()
  criteria!: Record<string, unknown>;

  @ApiProperty({ maxLength: 60 })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  criteriaKind!: string;

  @ApiProperty({ enum: [RECOGNITION_AUDIENCE] })
  @IsIn([RECOGNITION_AUDIENCE])
  audience!: typeof RECOGNITION_AUDIENCE;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  altText!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  correctionRule!: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  consentRef!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  effectiveFrom!: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  effectiveTo?: Date;
}

/**
 * Body for POST /recognition/awards (FR-009). `intent_id` makes the mutation
 * idempotent; `studentRef` is the learner the award is for, checked against
 * the caller's scope by the service.
 */
export class PublishRecognitionAwardDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all')
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID('all')
  definitionId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID('all')
  studentRef!: string;
}

/** Body for POST /recognition/awards/:awardId/corrections (FR-010). */
export class CorrectRecognitionAwardDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all')
  intent_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;
}
