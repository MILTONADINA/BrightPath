import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OptionAnswerDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
}

export class OptionPairDto {
  @ApiProperty() subject!: string;
  @ApiProperty() other!: string;
}

/** One row of a picker; which fields it carries depends on the kind asked. */
export class OptionRowDto {
  @ApiProperty({ description: 'Record id, or the subject code' }) id!: string;
  @ApiPropertyOptional() name?: string;
  @ApiPropertyOptional() is_core?: boolean;
  @ApiPropertyOptional() year?: string;
  @ApiPropertyOptional() cohort?: string;
  @ApiPropertyOptional() version?: number;
  @ApiPropertyOptional() confirmed?: boolean;
  @ApiPropertyOptional({ type: [String] }) subjects?: string[];
  @ApiPropertyOptional({ type: [String] }) subjectNames?: string[];
  @ApiPropertyOptional() minimum?: number;
  @ApiPropertyOptional() maximum?: number;
  @ApiPropertyOptional({ type: [OptionPairDto] }) exclusions?: OptionPairDto[];
  @ApiPropertyOptional({ type: [OptionPairDto] })
  prerequisites?: OptionPairDto[];
}

export class OptionPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ nullable: true, type: String }) nextCursor!: string | null;
}

export class OptionPageDto {
  @ApiProperty({ type: [OptionRowDto], maxItems: 50 }) data!: OptionRowDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: OptionPageMetaDto }) meta!: OptionPageMetaDto;
}
