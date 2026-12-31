import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OfflineOperationOptionDto {
  @ApiProperty() catalogue_operation_id!: string;
  @ApiProperty() label!: string;
  @ApiProperty() surface!: string;
  @ApiProperty() journey_id!: string;
  @ApiProperty() custody_class!: string;
  @ApiProperty() retention_rule!: string;
  @ApiProperty() purge_rule!: string;
}

export class OfflineOperationOptionsDto {
  @ApiProperty({ type: [OfflineOperationOptionDto] })
  operations!: OfflineOperationOptionDto[];
}

export class OfflineVersionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() profile_id!: string;
  @ApiProperty() surface!: string;
  @ApiProperty() journey_id!: string;
  @ApiProperty() catalogue_operation_id!: string;
  @ApiProperty() custody_class!: string;
  @ApiProperty() retention_rule!: string;
  @ApiProperty() purge_rule!: string;
  @ApiProperty({ format: 'date-time' }) effective_from!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: Date | null;
  @ApiProperty({ format: 'date-time' }) created_at!: Date;
  @ApiPropertyOptional({ enum: ['PUBLISHED', 'WITHDRAWN'] })
  state?: 'PUBLISHED' | 'WITHDRAWN';
}

export class OfflineVersionPageDto {
  @ApiProperty({ type: [OfflineVersionDto] })
  items!: OfflineVersionDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
