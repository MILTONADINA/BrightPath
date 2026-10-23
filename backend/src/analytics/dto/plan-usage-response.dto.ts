import { ApiProperty } from '@nestjs/swagger';

/** `GET analytics/usage/realtime`: tenant-wide plan-usage figures. */
export class PlanUsageDto {
  @ApiProperty({ type: 'integer' }) seats_used!: number;
  @ApiProperty({ type: 'integer' }) staff_count!: number;
  @ApiProperty({ type: 'integer' }) sms_sent!: number;
  @ApiProperty({ type: 'integer' }) whatsapp_sent!: number;
  @ApiProperty({ type: 'number' }) storage_gb!: number;
  @ApiProperty({ format: 'date-time' }) periodStart!: string;
  @ApiProperty({ format: 'date-time' }) periodEnd!: string;
  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'Not tracked: always null',
  })
  api_calls!: number | null;
}
