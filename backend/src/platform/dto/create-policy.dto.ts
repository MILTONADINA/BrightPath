import { IsString, IsObject } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePolicyDto {
  @ApiProperty({ description: 'Organization ID the policy belongs to' })
  @IsString()
  organization_id!: string;

  @ApiProperty({ description: 'Type of policy template' })
  @IsString()
  template_type!: string;

  @ApiProperty({ description: 'Policy name' })
  @IsString()
  name!: string;

  @ApiProperty({ description: 'Policy description' })
  @IsString()
  description!: string;

  @ApiProperty({ description: 'Policy template data' })
  @IsObject()
  template_data!: Record<string, unknown>;
}
