import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * BP-APPLICATION-EVIDENCE-REQUEST-001 body. `organization_id` names the school
 * leaf the application belongs to; the service checks it against the
 * application row, so a mismatch is the same not-found answer as an unknown id.
 * `purpose` must be one of the school's approved evidence purposes; the service
 * refuses anything else (a request never expands collection).
 */
export class RequestEvidenceDto {
  @ApiProperty({
    maxLength: 120,
    description: 'Client-generated stable intent identifier for replay',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    maxLength: 80,
    description: 'Approved evidence purpose, e.g. BIRTH_CERTIFICATE',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  purpose!: string;
}
