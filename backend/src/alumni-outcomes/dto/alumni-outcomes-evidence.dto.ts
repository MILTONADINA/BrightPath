import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class AlumniEvidenceSchoolDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class AlumniEvidenceSubmitDto extends AlumniEvidenceSchoolDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Identity of a verified receipt; no values come from here',
  })
  @IsUUID()
  receipt_id!: string;
}

export class AlumniEvidenceListQueryDto extends AlumniEvidenceSchoolDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ maxLength: 200, description: 'Last subject key seen' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  after?: string;
}
