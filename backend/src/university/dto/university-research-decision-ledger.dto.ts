import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { RESEARCH_CAPABILITY_IDS } from '../../common/capabilities/research-supervision.capabilities';
import { LifecycleSchoolQueryDto } from './university-research-lifecycle.dto';

export class ResearchDecisionWriteDto extends LifecycleSchoolQueryDto {
  @ApiProperty() @IsUUID() subject_user_id!: string;
  @ApiProperty() @IsUUID() intent_id!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) reason!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) evidence!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) provenance!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  valid_from!: Date;
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  valid_to!: Date;
  @ApiPropertyOptional() @IsOptional() @IsUUID() project_id?: string;
  @ApiPropertyOptional({ enum: RESEARCH_CAPABILITY_IDS })
  @IsOptional()
  @IsIn(RESEARCH_CAPABILITY_IDS)
  capability?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() supersedes_id?: string;
  @ApiPropertyOptional({
    description:
      'Ending only: a panel or grant row recorded outside the ledger; send this or supersedes_id.',
  })
  @IsOptional()
  @IsUUID()
  resource_id?: string;
}
export class ResearchDecisionQueryDto extends LifecycleSchoolQueryDto {
  @ApiProperty() @IsUUID() resource_id!: string;
  @ApiProperty({ enum: ['appoint', 'issue'] })
  @IsIn(['appoint', 'issue'])
  action!: 'appoint' | 'issue';
}
export class LifecycleIdParamsDto {
  @ApiProperty() @IsUUID() id!: string;
}
export class ResearchDecisionView {
  @ApiProperty() @IsUUID() id!: string;
  @ApiProperty() @IsString() @MaxLength(16) action!: string;
  @ApiProperty() organization_id!: string;
  @ApiProperty() @IsUUID() subject_user_id!: string;
  @ApiProperty({ nullable: true, type: String }) project_id!: string | null;
  @ApiProperty({ nullable: true, type: String }) capability!: string | null;
  @ApiProperty() @IsUUID() resource_id!: string;
  @ApiProperty({ nullable: true, type: String }) supersedes_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) valid_from!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) valid_to!: Date;
}
