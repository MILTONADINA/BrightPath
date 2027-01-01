import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class ViewLearnersQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class ViewLearnerDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() full_name!: string;
  @ApiProperty() admission_number!: string;
}

export class ViewLearnerPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ViewLearnerDto] }) data!: ViewLearnerDto[];
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;
}

export class LearnerIndicatorDto {
  @ApiProperty({ format: 'uuid' }) value_id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: [String] }) sources!: string[];
  @ApiProperty({
    nullable: true,
    type: String,
    description: 'A raw count as a string; null is no data, never zero',
  })
  value!: string | null;
  @ApiProperty({ type: [String] }) missing!: string[];
  @ApiProperty({ type: [String] }) stale!: string[];
  @ApiProperty() window_start!: string;
  @ApiProperty() window_end!: string;
  @ApiProperty() computed_at!: string;
}

export class LearnerIndicatorListDto {
  @ApiProperty({ type: [LearnerIndicatorDto] }) data!: LearnerIndicatorDto[];
}
