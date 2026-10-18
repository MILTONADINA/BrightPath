import { IsString, IsObject, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePolicyDto {
  @ApiProperty({ description: 'Organization ID the policy belongs to' })
  @IsUUID()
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
