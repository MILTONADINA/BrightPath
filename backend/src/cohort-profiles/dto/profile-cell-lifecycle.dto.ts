import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  NamedLifecycleIntentDto,
  NamedLifecyclePageMetaDto,
} from '../../approver-grants/named-lifecycle.dto';

const DIMENSIONS = [
  'country',
  'institution',
  'locale',
  'device',
  'identity',
  'provider',
  'journey',
  'data_owner',
];
const STATUSES = ['EVIDENCED', 'UNAVAILABLE', 'PLANNED'];

export class ProfileCellInputDto {
  @ApiProperty({ enum: DIMENSIONS })
  @IsIn(DIMENSIONS)
  dimension!: string;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  subject!: string;

  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  label!: string;

  @ApiProperty({ enum: STATUSES })
  @IsIn(STATUSES)
  status!: string;

  @ApiPropertyOptional({
    maxLength: 256,
    description: 'Required when the status is EVIDENCED',
  })
  @ValidateIf(
    (cell: ProfileCellInputDto) =>
      cell.status === 'EVIDENCED' || cell.evidence_ref !== undefined,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  evidence_ref?: string;

  @ApiPropertyOptional({ maxLength: 128 })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  owner?: string;
}

/** One whole profile version: a cell left out is not carried over. */
export class ProfileCellDraftDto extends NamedLifecycleIntentDto {
  @ApiProperty({ maxLength: 64 })
  @Matches(/^[A-Za-z0-9_.-]{1,64}$/)
  profile_key!: string;

  @ApiProperty({ type: [ProfileCellInputDto], maxItems: 100 })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ProfileCellInputDto)
  cells!: ProfileCellInputDto[];
}

export class ProfileCellPageQueryDto {
  @ApiProperty({ maxLength: 64 })
  @Matches(/^[A-Za-z0-9_.-]{1,64}$/)
  profile_key!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  after?: string;
}

export class ProfileCellDraftViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() profile_key!: string;
  @ApiProperty() base_version!: number;
  @ApiProperty({ type: [ProfileCellInputDto] }) cells!: ProfileCellInputDto[];
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class ProfileCellPublicationViewDto {
  @ApiProperty() profile_key!: string;
  @ApiProperty() profile_version!: number;
  @ApiProperty({ format: 'uuid' }) draft_id!: string;
  @ApiProperty({ format: 'uuid' }) published_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class ProfileCellViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() profile_key!: string;
  @ApiProperty() profile_version!: number;
  @ApiProperty() dimension!: string;
  @ApiProperty() subject!: string;
  @ApiProperty() label!: string;
  @ApiProperty() status!: string;

  @ApiProperty({ type: String, nullable: true })
  evidence_ref!: string | null;

  @ApiProperty({ type: String, nullable: true })
  owner!: string | null;
}

export class ProfileCellDraftPageDto {
  @ApiProperty({ type: [ProfileCellDraftViewDto] })
  data!: ProfileCellDraftViewDto[];

  @ApiProperty({ type: NamedLifecyclePageMetaDto })
  meta!: NamedLifecyclePageMetaDto;
}

export class ProfileCellPageDto {
  @ApiProperty({ type: [ProfileCellViewDto] }) data!: ProfileCellViewDto[];

  @ApiProperty({ type: NamedLifecyclePageMetaDto })
  meta!: NamedLifecyclePageMetaDto;
}
