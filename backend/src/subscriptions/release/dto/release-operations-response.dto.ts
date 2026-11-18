import { ApiProperty } from '@nestjs/swagger';

/** One catalogued atomic operation and its admission in the active profile. */
export class ReleaseOperationRowDto {
  @ApiProperty() catalogue_operation_id!: string;
  @ApiProperty({ enum: ['SAAS', 'ACCOUNT_IDENTITY', 'RELEASE_CONTROL'] })
  group!: string;
  @ApiProperty() requirement_id!: string;
  @ApiProperty() acceptance_id!: string;
  @ApiProperty({ type: String, enum: ['GET', 'POST'], nullable: true })
  method!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Route relative to /api/v1; null when no route exists yet',
  })
  path!: string | null;
  @ApiProperty() enabled!: boolean;
  @ApiProperty({
    enum: [
      'NOT_CATALOGUED',
      'NOT_ENABLED',
      'GROUP_AUTHORITY_ABSENT',
      'SIGNED_DECISION_ABSENT',
    ],
    isArray: true,
  })
  refusals!: string[];
}

/** GET /platform/release/operations (FR-002, US-93.1): offset-cursor page. */
export class ReleaseOperationsPageDto {
  @ApiProperty() profile_id!: string;
  @ApiProperty({ type: [ReleaseOperationRowDto] })
  data!: ReleaseOperationRowDto[];
  @ApiProperty({ type: Number, nullable: true }) next_cursor!: number | null;
}
