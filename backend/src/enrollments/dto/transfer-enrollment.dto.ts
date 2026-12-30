import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { IsOptional, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// Qualified so Swagger preserves newClassSectionId/newGradeLevelId rather than
// publishing the misc enrollment-history transfer fields for this route.
export class EnrollmentsTransferEnrollmentDto {
  @ApiProperty({
    description: 'Target class section identifier',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  newClassSectionId!: string;

  @ApiPropertyOptional({
    description: 'Target grade level identifier',
    format: 'uuid',
  })
  @IsOptional()
  @CanonicalUuid()
  @IsUUID()
  newGradeLevelId?: string;
}
