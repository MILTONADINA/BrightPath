import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { LifecycleSchoolQueryDto } from './university-research-lifecycle.dto';

export class ResearchDecisionListQueryDto extends LifecycleSchoolQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() cursor?: string;
}
export class ResearchDecisionChoiceQueryDto extends ResearchDecisionListQueryDto {
  @ApiProperty({ enum: ['project', 'person', 'capability'] })
  @IsIn(['project', 'person', 'capability'])
  kind!: 'project' | 'person' | 'capability';
}
export class ResearchDecisionListItemView {
  @ApiProperty() @IsUUID() id!: string;
  @ApiProperty() @IsString() @MaxLength(16) action!: string;
  @ApiProperty() @IsUUID() resource_id!: string;
  @ApiProperty() @IsUUID() subject_user_id!: string;
  @ApiProperty({ nullable: true, type: String }) subject_name!: string | null;
  @ApiProperty({ nullable: true, type: String }) project_id!: string | null;
  @ApiProperty({ nullable: true, type: String }) project_title!: string | null;
  @ApiProperty({ nullable: true, type: String }) capability!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) valid_from!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) valid_to!: Date;
  @ApiProperty({ description: 'An ending or revocation is recorded.' })
  @IsBoolean()
  ended!: boolean;
}
export class ResearchDecisionListView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  @IsIn(['LIVE_KEYSET'])
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ResearchDecisionListItemView], maxItems: 100 })
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ResearchDecisionListItemView)
  items!: ResearchDecisionListItemView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}
export class ResearchDecisionChoiceView {
  @ApiProperty() @IsString() @MaxLength(100) id!: string;
  @ApiProperty() @IsString() @MaxLength(600) label!: string;
}
export class ResearchDecisionChoiceListView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  @IsIn(['LIVE_KEYSET'])
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ResearchDecisionChoiceView], maxItems: 100 })
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ResearchDecisionChoiceView)
  items!: ResearchDecisionChoiceView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}
