import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { CursorListQueryDto } from '../../common/dto/cursor-list-query.dto';

export class FeeReminderLogsQueryDto extends CursorListQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Restrict to one rule' })
  @IsOptional()
  @IsUUID()
  ruleId?: string;
}
