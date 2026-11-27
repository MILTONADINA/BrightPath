import { ApiProperty } from '@nestjs/swagger';

/** One grade version as the lifecycle reads show it (grade-version-view.helper.ts GradeVersionView). */
export class AcademicPublicationGradeVersionViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
  @ApiProperty({ format: 'uuid' })
  assessment_id!: string;
  @ApiProperty({ format: 'uuid' })
  learner_id!: string;
  @ApiProperty()
  version!: number;
  @ApiProperty()
  state!: string;
  @ApiProperty()
  source!: string;
  /** Exact decimal string; null when no value is entered. */
  @ApiProperty({ type: String, nullable: true })
  value!: string | null;
  @ApiProperty({ enum: ['NOT_ENTERED', 'ENTERED'] })
  value_status!: 'NOT_ENTERED' | 'ENTERED';
  /** Exact decimal string. */
  @ApiProperty()
  max_value!: string;
  @ApiProperty({ type: Number, nullable: true })
  base_version!: number | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_version_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  correction_of_version_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  appeal_id!: string | null;
  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;
  @ApiProperty({ format: 'uuid' })
  acted_by!: string;
  @ApiProperty({ format: 'date-time' })
  acted_at!: string;
}

export class AcademicPublicationGradeCohortLearnerDto {
  @ApiProperty({ format: 'uuid' })
  learner_id!: string;
  /** Full name, else admission number. */
  @ApiProperty()
  label!: string;
}

/** BP-GRADE-DRAFT-001 supporting read (INV-AUTHZ-046): the draft roster and each listed learner's newest version. */
export class AcademicPublicationGradeCohortDto {
  @ApiProperty({ format: 'uuid' })
  assessment_id!: string;
  /** The exact maximum the draft write enforces, as a decimal string. */
  @ApiProperty()
  max_value!: string;
  @ApiProperty({
    type: [AcademicPublicationGradeCohortLearnerDto],
    maxItems: 100,
  })
  learners!: AcademicPublicationGradeCohortLearnerDto[];
  /** Newest version per listed learner; a learner with no version is absent. */
  @ApiProperty({
    type: [AcademicPublicationGradeVersionViewDto],
    maxItems: 100,
  })
  latest_versions!: AcademicPublicationGradeVersionViewDto[];
  /** True when the roster has more than 100 learners: the list is incomplete, never silently. */
  @ApiProperty()
  truncated!: boolean;
}
