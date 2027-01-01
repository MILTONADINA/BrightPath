import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import {
  SURFACES,
  type Surface,
} from '../../common/deployment-artifact-identity.helper';
import { ReleaseEvidenceRecordDto } from './record-release-evidence.dto';

export const EVIDENCE_PAGE_DEFAULT = 25;

export class ReleaseEvidencePageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Id of the last row seen' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class ReleaseEvidenceRecordsQueryDto extends ReleaseEvidencePageQueryDto {
  @ApiPropertyOptional({ enum: SURFACES })
  @IsOptional()
  @IsIn(SURFACES)
  surface?: Surface;
}

export class ReleaseEvidenceListItemDto extends ReleaseEvidenceRecordDto {
  @ApiProperty({
    nullable: true,
    type: String,
    description: 'The correction of this record; null while it is in force',
  })
  superseded_by_id!: string | null;
}

export class ReleaseEvidenceRecordPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [ReleaseEvidenceListItemDto] })
  items!: ReleaseEvidenceListItemDto[];
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

export class PublishedReleaseDto {
  @ApiProperty() release_manifest_digest!: string;
  @ApiProperty() manifest_id!: string;
  @ApiProperty() generation!: number;
  @ApiProperty() artifact_digest!: string;
  @ApiProperty() catalogue_digest!: string;
}

export class PublishedReleasePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [PublishedReleaseDto] })
  items!: PublishedReleaseDto[];
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}
