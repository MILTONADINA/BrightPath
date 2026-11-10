import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CreatePayrollBankFileDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The approved payroll period a bank file is requested for',
  })
  @IsUUID()
  period_id!: string;
}
