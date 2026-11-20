import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Operator invitation of the first school administrator (feature 30 V1
 * catalogue: "only the operator invites administrators"). The role is fixed by
 * the server (school_administrator); no role, ceiling, tenant-from-body or
 * actor field exists. The tenant comes from the path and is server-validated,
 * the leaf school is server-validated against that tenant (ADR-006).
 */
export class PlatformAdministratorInvitationIssueDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Leaf school of the path tenant',
    format: 'uuid',
  })
  @IsUUID()
  leaf_school_id!: string;

  @ApiProperty({
    description: 'Contact the invitation is delivered to',
    maxLength: 254,
  })
  @IsString()
  @MaxLength(254)
  @IsEmail({ allow_display_name: false, require_tld: true })
  contact_email!: string;
}
