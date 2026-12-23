import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, Matches, ValidateIf } from 'class-validator';
import {
  RecordBoundaryResourcePublishDto,
  RecordBoundaryResourceSupersedeDto,
  RecordBoundaryResourceViewDto,
} from './dto/record-boundary-resource.dto';

/** Why a booking is listed for revalidation (FR-038). */
export const REVALIDATION_REASONS = [
  'FACILITY_LINK_CHANGED',
  'CAPACITY_REDUCED',
  'KIND_CHANGED',
  'AVAILABILITY_NOT_DECLARED',
  'OUTSIDE_AVAILABILITY',
  'SAFETY_ASSERTION_EXPIRED',
  'SAFETY_ASSERTION_UNVERIFIED',
] as const;

export type RevalidationReason = (typeof REVALIDATION_REASONS)[number];

export const FACILITY_NOT_LINKED = 'ACADEMIC_RESOURCE_FACILITY_NOT_LINKED';

const FACILITY_ID = {
  format: 'uuid',
  description:
    'Room record (facility) of this school that timetables book. Omitted on a ' +
    'superseding edit, the current link is kept; a link cannot be removed.',
} as const;

/** Omitted is allowed; `null` and anything that is not a uuid are refused. */
const omitted = (_: object, value: unknown) => value !== undefined;

export class AcademicResourcePublishDto extends RecordBoundaryResourcePublishDto {
  @ApiPropertyOptional(FACILITY_ID)
  @ValidateIf(omitted)
  @IsUUID()
  facility_id?: string;
}

export class AcademicResourceSupersedeDto extends RecordBoundaryResourceSupersedeDto {
  @ApiPropertyOptional(FACILITY_ID)
  @ValidateIf(omitted)
  @IsUUID()
  facility_id?: string;
}

export class AcademicResourceBookingDto {
  @ApiProperty({ format: 'uuid' }) reservation_id!: string;
  @ApiProperty({ format: 'uuid' }) timetable_version_id!: string;
  @ApiProperty({ type: 'integer' }) slot_no!: number;
  @ApiProperty({ format: 'uuid' }) facility_id!: string;
  @ApiProperty({ format: 'date-time' }) starts_at!: string;
  @ApiProperty({ format: 'date-time' }) ends_at!: string;
  @ApiProperty({ enum: REVALIDATION_REASONS, isArray: true })
  reasons!: RevalidationReason[];
}

/** Where a page ends: the start of its last booking and that reservation. */
const CURSOR =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export class AcademicResourceRevalidationQueryDto {
  @ApiPropertyOptional({ description: 'next_cursor of the previous page' })
  @ValidateIf(omitted)
  @Matches(CURSOR)
  cursor?: string;
}

/**
 * `NOT_DETERMINABLE` carries only `code`; `DETERMINED` carries the other
 * fields. An empty `bookings` means the change invalidates nothing.
 */
export class AcademicResourceRevalidationDto {
  @ApiProperty({ enum: ['DETERMINED', 'NOT_DETERMINABLE'] }) state!: string;
  @ApiPropertyOptional({ enum: [FACILITY_NOT_LINKED] }) code?: string;
  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Recorded instant of the change that bounds the list',
  })
  as_of?: string;
  @ApiPropertyOptional({ type: 'integer' }) limit?: number;
  @ApiPropertyOptional() has_more?: boolean;
  @ApiPropertyOptional({ description: 'Present when has_more: the next page' })
  next_cursor?: string;
  @ApiPropertyOptional({ type: [AcademicResourceBookingDto] })
  bookings?: AcademicResourceBookingDto[];
}

/** A published resource version with its room link. */
export class AcademicResourceLinkedViewDto extends RecordBoundaryResourceViewDto {
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  facility_id!: string | null;
}

/** A superseding edit, with the future bookings it invalidates (FR-038). */
export class AcademicResourceChangeViewDto extends AcademicResourceLinkedViewDto {
  @ApiProperty({ type: AcademicResourceRevalidationDto })
  revalidation!: AcademicResourceRevalidationDto;
}
