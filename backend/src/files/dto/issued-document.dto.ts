import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { ISSUANCE_STATES, IssuanceState } from '../issued-document.types';
import { FileIssuanceSchoolScopeDto } from './api-file-issuance.dto';

export class FileIssuanceDocumentRequestDto extends FileIssuanceSchoolScopeDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same issue',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ example: 'report_card', pattern: '^[a-z][a-z0-9_]{0,63}$' })
  @Matches(/^[a-z][a-z0-9_]{0,63}$/)
  purpose!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Subject record of the document',
  })
  @IsUUID()
  subject_id!: string;

  @ApiProperty({
    example: 'en-KE',
    pattern: '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$',
  })
  @Matches(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/)
  locale!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Prior issue this corrects',
  })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;
}

export class FileIssuanceDocumentListQueryDto extends FileIssuanceSchoolScopeDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor (last id of the previous page)',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ enum: ISSUANCE_STATES })
  @IsOptional()
  @IsIn(ISSUANCE_STATES)
  state?: IssuanceState;
}

export class FileIssuanceDocumentResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty({ enum: ISSUANCE_STATES }) state!: string;
  @ApiProperty({ format: 'date-time' }) stateChangedAt!: string;
  @ApiProperty({ minimum: 0 }) ageSeconds!: number;
  @ApiProperty({
    description: 'Source-frozen/generating longer than the stuck threshold',
  })
  stuck!: boolean;
  @ApiProperty({ format: 'uuid', nullable: true, type: String }) supersedesId!:
    string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  issuedAt!: string | null;
}

export class FileIssuanceDocumentListResponseDto {
  @ApiProperty({ type: [FileIssuanceDocumentResponseDto] })
  items!: FileIssuanceDocumentResponseDto[];
  @ApiProperty({ format: 'uuid', nullable: true, type: String }) nextCursor!:
    string | null;
}
