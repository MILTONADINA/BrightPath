import { ApiProperty } from '@nestjs/swagger';

export class KcseSubjectOptionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class KcseLearnerOptionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() admission_number!: string;
}

export class KcseDraftOptionsMetaDto {
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
  @ApiProperty() hasMore!: boolean;
}

export class KcseDraftOptionsDto {
  @ApiProperty({ type: [KcseSubjectOptionDto] })
  subjects!: KcseSubjectOptionDto[];
  @ApiProperty({ type: [KcseLearnerOptionDto] })
  data!: KcseLearnerOptionDto[];
  @ApiProperty({ type: KcseDraftOptionsMetaDto })
  meta!: KcseDraftOptionsMetaDto;
}
