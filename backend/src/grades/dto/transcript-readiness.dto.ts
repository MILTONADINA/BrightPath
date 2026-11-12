import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  OPERATION_AUTHORITIES,
  type TranscriptOperation,
} from '../transcript-authority-readiness.helper';

export class TranscriptReadinessParamsDto {
  @ApiProperty({
    enum: Object.keys(OPERATION_AUTHORITIES),
    description: 'Transcript operation whose authorities are checked',
  })
  @IsIn(Object.keys(OPERATION_AUTHORITIES))
  operation!: TranscriptOperation;
}

export class TranscriptReadinessQueryDto {
  @ApiPropertyOptional({
    description:
      'Issuer whose schema and disclosure policy are checked; omit for tenant-wide presence',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  issuer_id?: string;
}
