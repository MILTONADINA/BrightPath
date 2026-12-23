import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { HasSinglePartName } from '../../common/ux/single-part-name.decorator';
import {
  IsDateString,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

/**
 * Flat RPC-style payload the portal's CSV bulk-import sends (createStudentWithProfile).
 * Maps to a student record plus a linked guardian. tenant_id is resolved from the
 * caller's JWT downstream, never from this body.
 *
 * R79: date fields validate only NON-EMPTY values — the service treats an
 * empty string as absent (a blank value), so a blank CSV cell must
 * still pass, but a malformed address/date is rejected with a clean 400 instead
 * of being persisted (the per-row HTTP path lacked CreateStudentDto's guards).
 */
export class CreateStudentWithProfileDto {
  // Split into first_name/last_name (each @db.VarChar(100)) downstream.
  // FR-016: a single-part name is valid (family part persisted as '').
  @ApiProperty({
    description: 'Full name; a single name is valid',
    maxLength: 200,
  })
  @IsString()
  @MaxLength(200)
  @HasSinglePartName({ mode: 'full', given: 'p_full_name' })
  p_full_name!: string;
  // ledger students-22: p_email and p_phone are refused (not whitelisted). The
  // learner record has no email or phone column; guardian contact is p_guardian_*.
  @ApiPropertyOptional({ type: String, nullable: true })
  @ValidateIf(
    (o: CreateStudentWithProfileDto) =>
      o.p_date_of_birth !== '' && o.p_date_of_birth != null,
  )
  @IsDateString()
  p_date_of_birth!: string | null;
  @ApiProperty({ enum: ['male', 'female', 'other', 'prefer_not_to_say'] })
  @IsString()
  @IsIn(['male', 'female', 'other', 'prefer_not_to_say'])
  @MaxLength(20)
  p_gender!: string;
  @ApiProperty()
  @IsString()
  @Matches(/\S/, { message: 'p_admission_number must not be blank' })
  @MaxLength(100)
  p_admission_number!: string;
  @ApiProperty() @IsDateString() p_admission_date!: string;
  // Split into guardian first/last (each @db.VarChar(100)) downstream; the
  // service additionally guards each split token's length (a single >100-char
  // token can still overflow even when the whole string is < 200).
  @ApiProperty() @IsString() @MaxLength(200) p_guardian_name!: string;
  // guardians.phone_primary is @db.VarChar(20) NOT NULL — clamp here so an
  // over-long CSV phone yields a clean 400 instead of a Postgres 22001 → 500.
  @ApiProperty() @IsString() @MaxLength(20) p_guardian_phone!: string;
  @ApiProperty()
  @ValidateIf(
    (o: CreateStudentWithProfileDto) =>
      o.p_guardian_email !== '' && o.p_guardian_email != null,
  )
  @IsEmail()
  p_guardian_email!: string;
  // student_guardians.relationship is @db.VarChar(50) — clamp to match.
  @ApiProperty() @IsString() @MaxLength(50) p_guardian_relationship!: string;
  // INV-TENANCY-025: an explicit existing guardian (e.g. a sibling's) to link.
  @ApiPropertyOptional({
    description:
      'Existing guardian to link (same school). Needed to reuse a guardian whose phone or email matches; otherwise 409.',
    format: 'uuid',
  })
  @IsOptional()
  @CanonicalUuid()
  @IsUUID()
  p_guardian_id?: string;
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  p_medical_info!: string | null;
}
