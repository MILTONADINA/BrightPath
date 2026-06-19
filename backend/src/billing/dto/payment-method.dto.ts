import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** No body for delete / set-default — id comes from the route param. */
export class PaymentMethodIdParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id!: string;
}
