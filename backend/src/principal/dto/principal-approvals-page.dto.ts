import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Keyset page request for the principal approvals lists: at most 100 rows per page. */
export class PrincipalApprovalsPageQueryDto {
  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque cursor: the nextCursor of the previous page',
    maxLength: 2048,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}

export class ApprovalsPageMetaDto {
  @ApiProperty({ description: 'Rows matching the query across all pages' })
  total!: number;

  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class PendingAssessmentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() type!: string;
  @ApiProperty() max_marks!: number;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  due_date!: Date | null;
  @ApiProperty() is_published!: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({
    type: 'object',
    nullable: true,
    properties: { name: { type: 'string' } },
  })
  terms!: { name: string } | null;
}

export class PendingLeaveRequestDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) start_date!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) end_date!: Date;
  @ApiProperty() leave_type!: string;
  @ApiProperty({ type: String, nullable: true }) reason_category!:
    string | null;
  @ApiProperty() status!: string;
  @ApiProperty({
    minimum: 1,
    description:
      'Head version reviewed; send as expected_version to /decisions',
  })
  version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({
    type: 'object',
    nullable: true,
    properties: {
      profiles: {
        type: 'object',
        nullable: true,
        properties: { full_name: { type: 'string' } },
      },
    },
  })
  staff!: { profiles: { full_name: string } | null } | null;
}

export class PendingAssessmentPageDto {
  @ApiProperty({ type: [PendingAssessmentDto] }) data!: PendingAssessmentDto[];
  @ApiProperty({ type: ApprovalsPageMetaDto }) meta!: ApprovalsPageMetaDto;
}

export class PendingLeaveRequestPageDto {
  @ApiProperty({ type: [PendingLeaveRequestDto] })
  data!: PendingLeaveRequestDto[];
  @ApiProperty({ type: ApprovalsPageMetaDto }) meta!: ApprovalsPageMetaDto;
}

/** Pending staff leave-request approval count. */
export class PrincipalLeaveRequestsCountDto {
  @ApiProperty({ minimum: 0, example: 3 })
  count!: number;
}
