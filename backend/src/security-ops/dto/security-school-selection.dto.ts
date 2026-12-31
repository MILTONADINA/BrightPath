import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/**
 * Feature 33 AC-SCHOOL-PICK: the school a person with several names. Published
 * here; read and checked by SecuritySchoolSelectionGuard and taken out of the
 * request by SecuritySchoolStripInterceptor, so no handler reads it.
 */
export class SecuritySchoolSelectionDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'One of GET /security-ops/my-schools',
  })
  @IsOptional()
  @IsUUID()
  school_id?: string;

  constructor() {
    // No own property at all: an `undefined` one is refused as an
    // unknown field and would change a stored intent digest.
    delete this.school_id;
  }
}
