import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * Link an existing tenant (institution) to an organization group. This is a
 * PLATFORM_ADMIN cross-tenant grouping op, so the tenant comes from the body
 * (the tenant being added), NOT the caller — but the caller is platform-gated
 * at the controller and the org/tenant ids are validated as UUIDs.
 */
export class AssignInstitutionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Tenant to add to the organization',
  })
  @IsNotEmpty()
  @IsUUID()
  tenantId!: string;

  @ApiPropertyOptional({
    description: 'Institution type label',
    example: 'school',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  institutionType?: string;
}
