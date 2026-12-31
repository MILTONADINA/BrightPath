import { ApiProperty, IntersectionType } from '@nestjs/swagger';
import { IsInt, IsUUID, Max, Min } from 'class-validator';
import {
  PublicationApprovalDto,
  RecordIntentDto,
} from './publication-approval.dto';

export class CapacityValuesDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  programme_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  period_id!: string;

  @ApiProperty({ type: 'integer', minimum: 0, maximum: 100000 })
  @IsInt()
  @Min(0)
  @Max(100000)
  capacity!: number;
}

export class RecordCapacityDto extends IntersectionType(
  CapacityValuesDto,
  RecordIntentDto,
) {}

export class PublishCapacityDto extends IntersectionType(
  CapacityValuesDto,
  PublicationApprovalDto,
) {}
