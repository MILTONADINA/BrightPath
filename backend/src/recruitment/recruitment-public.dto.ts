import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RecruitmentPageQueryDto } from './recruitment-page.dto';

/** Keyset page query for the public requisition list (at most 100). Not admitted in release 1 (O-32-1). */
export class RecruitmentPublicRequisitionsQueryDto extends RecruitmentPageQueryDto {}

/**
 * One published, open requisition as an applicant would see it once a
 * recruitment profile enables intake. It carries no reviewer, conflict,
 * compensation-authority or applicant field.
 */
export class RecruitmentPublicRequisitionItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ minimum: 1 })
  version_no!: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  purpose!: string | null;

  @ApiProperty({ type: [String] })
  essential_criteria!: string[];

  @ApiPropertyOptional({ type: String, nullable: true })
  location!: string | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  published_at!: string | null;
}

/** One keyset page of public requisitions; `has_more` declares completeness. */
export class RecruitmentPublicRequisitionPageDto {
  @ApiProperty({ type: [RecruitmentPublicRequisitionItemDto] })
  data!: RecruitmentPublicRequisitionItemDto[];

  @ApiProperty()
  has_more!: boolean;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  next_after!: string | null;
}
