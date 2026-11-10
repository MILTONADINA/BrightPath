import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * FR-009 / FR-020: assigns one investigator to a conduct case. The assigner is the
 * authenticated actor; the investigator must hold a clear conflict-register check.
 */
export class AssignInvestigatorDto {
  @ApiProperty({
    description:
      'Client intent identity; a replay returns the first assignment',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Investigator (a current user of the case school)',
    format: 'uuid',
  })
  @IsUUID()
  investigator_user_id!: string;
}
