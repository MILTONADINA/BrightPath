import { AccommodationPageMetaDto } from './tertiary-accommodation-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export const HOSTEL_CHANGE_KINDS = [
  'amend',
  'retire',
  'reopen',
  'room_add',
  'room_close',
  'room_reopen',
] as const;
export type HostelChangeKind = (typeof HOSTEL_CHANGE_KINDS)[number];

/** A proposed change to an approved hostel (feature 06 FR-019). */
export class ProposeHostelChangeDto {
  @ApiProperty({ enum: HOSTEL_CHANGE_KINDS })
  @IsIn(HOSTEL_CHANGE_KINDS)
  kind!: HostelChangeKind;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  hostel_name?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  hostel_type?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  mess_attached?: boolean;

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((dto: ProposeHostelChangeDto) =>
    ['room_close', 'room_reopen'].includes(dto.kind),
  )
  @IsUUID()
  room_id?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @ValidateIf((dto: ProposeHostelChangeDto) => dto.kind === 'room_add')
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  room_number?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 500 })
  @ValidateIf((dto: ProposeHostelChangeDto) => dto.kind === 'room_add')
  @IsInt()
  @Min(1)
  @Max(500)
  capacity?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(-10)
  @Max(200)
  floor?: number;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  block?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  room_type?: string;
}

export class HostelChangeViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) hostel_id!: string;
  @ApiProperty() hostel_name!: string;
  @ApiProperty({ enum: HOSTEL_CHANGE_KINDS }) kind!: string;
  @ApiProperty({ description: 'What would change, in words' }) summary!: string;
  @ApiProperty({ description: 'Send it back with the approval' })
  version!: number;
}

/** An approval names the version the approver read. */
export class ReviewedVersionDto {
  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  version!: number;
}

export class HostelChangePageDto {
  @ApiProperty({ type: [HostelChangeViewDto] }) data!: HostelChangeViewDto[];
  @ApiProperty({ type: AccommodationPageMetaDto })
  meta!: AccommodationPageMetaDto;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
