import { IsString, IsObject, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePolicyDto {
  // organization_id is a real FK (policy_templates.organization_id) but the
  // service overrides it with the caller's tenant org, so the body value is
  // discarded — kept a plain string to avoid rejecting placeholder callers.
  @ApiProperty({ description: 'Organization ID the policy belongs to' })
  @IsString()
  organization_id!: string;

  @ApiProperty({ description: 'Type of policy template' })
  @IsString()
  @MaxLength(100)
  template_type!: string;

  @ApiProperty({ description: 'Policy name' })
  @IsString()
  @MaxLength(200)
  name!: string;

  @ApiProperty({ description: 'Policy description' })
  @IsString()
  @MaxLength(2000)
  description!: string;

  @ApiProperty({ description: 'Policy template data' })
  @IsObject()
  template_data!: Record<string, unknown>;
}
