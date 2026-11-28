import { ApiProperty } from '@nestjs/swagger';

/**
 * INV-CONTRACT-023: 201 bodies of the alumni-outcomes write routes, exactly as
 * their services build them (each replay returns the same projection).
 */

/** AlumniMetricsService.activate: the definition id, ACTIVE and its version. */
export class AlumniOutcomesMetricActivatedDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, enum: ['ACTIVE'] })
  state!: 'ACTIVE';

  @ApiProperty({ type: 'integer' })
  version!: number;
}

/** AlumniEmploymentOutcomesService.freezeCohort: no person id is returned. */
export class AlumniOutcomesCohortFrozenDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: 'integer' })
  row_count!: number;

  @ApiProperty({ type: String, description: 'Digest of the frozen members' })
  member_digest!: string;
}

/** AlumniRegulatorSubmissionsService.submit: a duplicate dataset returns the same record. */
export class AlumniOutcomesRegulatorSubmissionViewDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String })
  regulator!: string;

  @ApiProperty({ type: String })
  schema_version!: string;

  @ApiProperty({ type: String })
  dataset_digest!: string;

  @ApiProperty({ type: String, description: 'PREPARED when first recorded' })
  state!: string;
}
