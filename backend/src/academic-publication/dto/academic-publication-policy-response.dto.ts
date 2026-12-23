import { ApiProperty } from '@nestjs/swagger';
import { AcademicPublicationPolicyDraftDto } from './academic-publication-policy.dto';

export class AcademicPublicationPolicyTemplateDto extends AcademicPublicationPolicyDraftDto {
  @ApiProperty({ enum: [true], example: true })
  template!: true;
}

/** Allow-list excludes persistence-only columns and future internal fields. */
export class AcademicPublicationPolicyResponseDto extends AcademicPublicationPolicyDraftDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  signed_at!: Date | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  signed_by!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  superseded_at!: Date | null;
}

/** Null is a successful empty read, never the template and never a 404. */
export class AcademicPublicationPolicyCurrentDto {
  @ApiProperty({ type: AcademicPublicationPolicyResponseDto, nullable: true })
  policy!: AcademicPublicationPolicyResponseDto | null;
}
