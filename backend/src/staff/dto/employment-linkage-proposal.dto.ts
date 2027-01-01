import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsUUID, Min } from 'class-validator';

/** How the two records were shown to be one person. A closed list: nothing typed. */
export const LINK_PROOF_CLASSES = [
  'identity_document_seen',
  'school_records_compared',
  'person_confirmed',
] as const;

export class EmploymentLinkageProposalListQueryDto {
  @ApiProperty()
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class EmploymentLinkageProposeDto {
  @ApiProperty()
  @IsUUID()
  intent_id!: string;

  @ApiProperty()
  @IsUUID()
  organization_id!: string;

  @ApiProperty()
  @IsUUID()
  left_staff_id!: string;

  @ApiProperty()
  @IsUUID()
  right_staff_id!: string;

  @ApiProperty({ enum: LINK_PROOF_CLASSES })
  @IsIn(LINK_PROOF_CLASSES)
  proof_class!: (typeof LINK_PROOF_CLASSES)[number];
}

export class EmploymentLinkageConfirmDto {
  @ApiProperty()
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minimum: 1, description: 'The version that was read' })
  @IsInt()
  @Min(1)
  expected_version!: number;
}

export class EmploymentLinkageProposalAnswerDto {
  @ApiProperty() id!: string;
  @ApiProperty() organization_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: ['proposed', 'confirmed'] }) state!: string;
  @ApiProperty() acted_by!: string;
}

export class EmploymentLinkageProposalItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() left_staff_id!: string;
  @ApiProperty() right_staff_id!: string;
  @ApiProperty() left_name!: string;
  @ApiProperty() right_name!: string;
  @ApiProperty({ enum: LINK_PROOF_CLASSES }) proof_class!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: ['proposed', 'confirmed'] }) state!: string;
  @ApiProperty({ description: 'False when the caller may not confirm it' })
  can_confirm!: boolean;
}

export class EmploymentLinkageProposalPageDto {
  @ApiProperty({ type: [EmploymentLinkageProposalItemDto] })
  data!: EmploymentLinkageProposalItemDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class EmploymentPartitionWriteAnswerDto {
  @ApiProperty() id!: string;
  @ApiProperty() employment_id!: string;
  @ApiProperty() organization_id!: string;
  @ApiProperty() partition!: string;
  @ApiProperty() acted_by!: string;
}
