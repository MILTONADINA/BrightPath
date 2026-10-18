import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { PlatformPaginationQueryDto } from './platform-tenants-query.dto';

export type TransferRequestStatusFilter = 'pending' | 'reviewed';

/** Validated keyset filters for the platform principal-transfer queue. */
export class TransferRequestsQueryDto extends PlatformPaginationQueryDto {
  @ApiPropertyOptional({
    enum: ['pending', 'reviewed'],
    default: 'pending',
    description: 'Pending review queue or already-reviewed history',
  })
  @IsOptional()
  @IsIn(['pending', 'reviewed'])
  status: TransferRequestStatusFilter = 'pending';
}
