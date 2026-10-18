import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class ParentConsentDecisionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(100)
  consentType!: string;

  @ApiProperty()
  @IsBoolean()
  granted!: boolean;
}

export class ParentConsentBatchDto {
  @ApiProperty({ type: [ParentConsentDecisionDto], minItems: 1, maxItems: 20 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ParentConsentDecisionDto)
  decisions!: ParentConsentDecisionDto[];
}
