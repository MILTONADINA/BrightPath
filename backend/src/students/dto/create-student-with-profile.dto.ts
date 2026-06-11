import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

/**
 * Flat RPC-style payload the portal's CSV bulk-import sends (createStudentWithProfile).
 * Maps to a student record plus a linked guardian. tenant_id is resolved from the
 * caller's JWT downstream, never from this body.
 */
export class CreateStudentWithProfileDto {
  @ApiProperty() @IsString() p_full_name!: string;
  @ApiProperty() @IsString() p_email!: string;
  @ApiProperty() @IsString() p_phone!: string;
  @ApiProperty({ nullable: true })
  @IsOptional()
  @IsString()
  p_date_of_birth!: string | null;
  @ApiProperty() @IsString() p_gender!: string;
  @ApiProperty() @IsString() p_admission_number!: string;
  @ApiProperty() @IsString() p_admission_date!: string;
  @ApiProperty() @IsString() p_guardian_name!: string;
  @ApiProperty() @IsString() p_guardian_phone!: string;
  @ApiProperty() @IsString() p_guardian_email!: string;
  @ApiProperty() @IsString() p_guardian_relationship!: string;
  @ApiProperty({ nullable: true })
  @IsOptional()
  @IsString()
  p_medical_info!: string | null;
}
