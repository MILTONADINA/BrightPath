import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { CursorListQueryDto } from '../../common/dto/cursor-list-query.dto';

/** Cursor-only subscription payment list: status filter plus limit/after. */
export class PaymentPageQueryDto extends CursorListQueryDto {
  @ApiPropertyOptional({ description: 'Filter by payment status' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}
