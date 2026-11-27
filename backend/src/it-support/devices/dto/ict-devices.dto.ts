import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { queryInt } from '../../../common/dto/query-int.transform';
import {
  ICT_ASSET_TAG_PATTERN,
  ICT_CUSTODY_REASON_MAX,
  ICT_DEVICE_STATUSES,
  ICT_DEVICE_TYPE_PATTERN,
  ICT_LOCATION_MAX,
  type IctDeviceStatus,
} from '../ict-devices.constants';

/** Keyset page query: `after` + `limit` 1..100 only (FR-002). */
export class IctDeviceListQueryDto {
  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: 100,
    default: 25,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit?: number = 25;

  @ApiPropertyOptional({
    description: 'Opaque cursor from meta.nextCursor',
    maxLength: 2048,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}

export class IctDeviceRegisterDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the first outcome',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school; must be covered by an ict.inventory.write grant',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 64,
    pattern: ICT_ASSET_TAG_PATTERN.source,
    example: 'LAP-0042',
  })
  @IsString()
  @Matches(ICT_ASSET_TAG_PATTERN)
  asset_tag!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 64,
    pattern: ICT_DEVICE_TYPE_PATTERN.source,
    example: 'laptop',
  })
  @IsString()
  @Matches(ICT_DEVICE_TYPE_PATTERN)
  type!: string;

  @ApiProperty({ enum: ICT_DEVICE_STATUSES })
  @IsIn(ICT_DEVICE_STATUSES)
  status!: IctDeviceStatus;

  @ApiPropertyOptional({
    maxLength: ICT_LOCATION_MAX,
    nullable: true,
    type: String,
  })
  @IsOptional()
  @IsString()
  @MaxLength(ICT_LOCATION_MAX)
  location?: string | null;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'Staff custodian in the same leaf; null = unassigned',
  })
  @IsOptional()
  @ValidateIf((_o, value) => value !== null)
  @IsUUID()
  custodian_id?: string | null;
}

/** PATCH body: correct custody by appending one custody event (compare-and-set). */
export class IctDeviceCustodyCorrectionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay yields exactly one custody event',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    type: 'integer',
    minimum: 1,
    description: 'Device version the caller read',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'New staff custodian; null returns the device to store',
  })
  @ValidateIf((_o, value) => value !== null)
  @IsUUID()
  to_custodian_id!: string | null;

  @ApiProperty({ minLength: 1, maxLength: ICT_CUSTODY_REASON_MAX })
  @IsString()
  @MinLength(1)
  @MaxLength(ICT_CUSTODY_REASON_MAX)
  @Matches(/\S/)
  reason!: string;
}

export class IctDeviceViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() asset_tag!: string;
  @ApiProperty() type!: string;
  @ApiProperty({ enum: ICT_DEVICE_STATUSES }) status!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  current_custodian_id!: string | null;
  @ApiProperty({ nullable: true, type: String }) location!: string | null;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
}

export class IctCustodyEventViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) device_id!: string;
  @ApiProperty({ type: 'integer' }) sequence_no!: number;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  from_custodian_id!: string | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  to_custodian_id!: string | null;
  @ApiProperty({ format: 'date-time' }) effective_at!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'null only for backfilled rows',
  })
  actor_id!: string | null;
}

export class IctDevicePageMetaDto {
  @ApiProperty({ type: 'integer' }) total!: number;
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ nullable: true, type: String }) nextCursor!: string | null;
}

export class IctDevicePageDto {
  @ApiProperty({ type: [IctDeviceViewDto] }) data!: IctDeviceViewDto[];
  @ApiProperty({ type: IctDevicePageMetaDto }) meta!: IctDevicePageMetaDto;
}

export class IctCustodyEventPageDto {
  @ApiProperty({ type: [IctCustodyEventViewDto] })
  data!: IctCustodyEventViewDto[];
  @ApiProperty({ type: IctDevicePageMetaDto }) meta!: IctDevicePageMetaDto;
}

export class IctDeviceMutationResultDto {
  @ApiProperty({ type: IctDeviceViewDto }) device!: IctDeviceViewDto;
  @ApiProperty({ type: IctCustodyEventViewDto, nullable: true })
  custody_event!: IctCustodyEventViewDto | null;
  @ApiProperty({
    description: 'true when this response replays an earlier committed intent',
  })
  replayed!: boolean;
}
