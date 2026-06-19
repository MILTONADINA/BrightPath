import { IsString, IsOptional, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Body for POST /staff/leave/requests/:id/deny. Unlike the stricter
 * RejectLeaveRequestDto, the reason is optional here so the portal's
 * one-click "deny" (which sends no body) works; a default is applied
 * server-side when omitted.
 */
export class DenyLeaveRequestDto {
  @ApiPropertyOptional({
    description: 'Optional reason for denying the request',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
