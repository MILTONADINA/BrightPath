import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class ReturnBookDto {
  @ApiPropertyOptional({
    description:
      'The physical condition of the returned copy is disputed. Recorded as a separate return fact; never creates a fine or blocks the return.',
  })
  @IsOptional()
  @IsBoolean()
  conditionDisputed?: boolean;
}
