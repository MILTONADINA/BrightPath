import { ApiProperty } from '@nestjs/swagger';

/** Statement returned by POST /staff: a hire never grants application access. */
export class EmploymentRelationshipsStaffHireAccessDto {
  @ApiProperty({ enum: [false] })
  granted!: false;

  @ApiProperty({ enum: [0] })
  grants_created!: 0;

  @ApiProperty({ type: String, nullable: true })
  requested_role!: string | null;

  @ApiProperty({
    enum: [false],
    description:
      'No proposal table exists yet; the requested role is not stored',
  })
  proposal_persisted!: false;

  @ApiProperty({ example: 'POST /user-roles' })
  grant_operation!: 'POST /user-roles';
}
