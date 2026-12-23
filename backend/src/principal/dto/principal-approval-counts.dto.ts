import { ApiProperty } from '@nestjs/swagger';

/**
 * DLP-3a: the aggregate pending-approval counts. `null` means the figure is
 * unavailable to this caller and was not counted; it is never a zero.
 */
export class PrincipalApprovalCountsDto {
  @ApiProperty({ type: 'integer' })
  assessments!: number;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'null unless the approval scope is tenant-wide',
  })
  expenses!: number | null;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'null when the caller holds no employment.leave.read grant',
  })
  leaveRequests!: number | null;
}
