import { ReconcileDto } from '../../dto/work-and-leave.dto';
import { IsString, IsOptional, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Body for POST /staff/leave/requests/:id/deny. Unlike the stricter
 * RejectLeaveRequestDto, the reason is optional here so the portal's
 * one-click "deny" may omit the reason; its client intent is still required.
 * A default reason is applied server-side when omitted.
 */
export class DenyLeaveRequestDto extends ReconcileDto {
  @ApiPropertyOptional({
    description: 'Optional reason for denying the request',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
