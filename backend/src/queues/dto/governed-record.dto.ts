import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID, Matches } from 'class-validator';

export class GovernedRecordIntentDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
}
export class GovernedRecordDecisionDto extends GovernedRecordIntentDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() draftId!: string;
}
export class RecordQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[1-9][0-9]{0,17}$/)
  before?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[a-z0-9_.:-]{1,36}$/)
  after?: string;
}
export class GovernedChoiceDto {
  @ApiProperty() value!: string;
  @ApiProperty() label!: string;
}
export class GovernedResultDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
}
export class GovernedVersionDto extends GovernedResultDto {
  @ApiProperty() subject!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() state!: string;
  @ApiProperty() own!: boolean;
  @ApiProperty() created!: string;
  @ApiPropertyOptional() first?: number;
  @ApiPropertyOptional() second?: number;
  @ApiPropertyOptional() expires?: string;
}
export class GovernedRecordPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [GovernedVersionDto] }) data!: GovernedVersionDto[];
  @ApiProperty({ type: [GovernedChoiceDto] }) choices!: GovernedChoiceDto[];
  @ApiPropertyOptional() before?: string;
  @ApiPropertyOptional() after?: string;
}
