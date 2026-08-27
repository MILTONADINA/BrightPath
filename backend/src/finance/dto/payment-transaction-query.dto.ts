import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { PAYMENT_RESPONSE_STATUSES } from './payment-response-vocabulary';

export class PaymentTransactionQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: PAYMENT_RESPONSE_STATUSES })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @IsIn(PAYMENT_RESPONSE_STATUSES)
  status?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  invoice_id?: string;
}
