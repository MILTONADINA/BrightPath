import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { LeaveStatus } from './create-leave-request.dto';

/**
 * The leave register is a newest-first keyset page: only `limit` and `after`
 * are honoured. `sort`, `page` and `before` are omitted so they are refused
 * (forbidNonWhitelisted) instead of being advertised and silently ignored.
 */
export class LeaveRequestQueryDto extends OmitType(PaginationQueryDto, [
  'sort',
  'page',
  'before',
] as const) {
  @ApiPropertyOptional({ enum: LeaveStatus })
  @IsOptional()
  @IsEnum(LeaveStatus)
  status?: LeaveStatus;
}
