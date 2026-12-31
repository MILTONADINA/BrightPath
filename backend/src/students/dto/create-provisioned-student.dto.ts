import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { ImportStudentRowDto } from './import-student-row.dto';

/** Canonical student mutation for an Auth/profile identity already provisioned. */
export class CreateProvisionedStudentDto extends ImportStudentRowDto {
  @ApiProperty({
    description:
      'Fresh profile identity provisioned by the authenticated bulk-account workflow',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  profile_id!: string;
}
