import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RiskFactorDto {
  @ApiProperty() factor!: string;
  @ApiProperty({ type: 'number' }) weight!: number;
  @ApiProperty() description!: string;
}

/** One computed risk score (`POST analytics/risk/calculate*`). */
export class StudentRiskScoreDto {
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiPropertyOptional() student_name?: string;
  @ApiProperty({ type: 'number' }) risk_score!: number;
  @ApiProperty({ enum: ['low', 'medium', 'high', 'critical'] })
  risk_level!: string;
  @ApiProperty({ type: [RiskFactorDto] }) factors!: RiskFactorDto[];
  @ApiProperty({ format: 'date-time' }) calculated_at!: string;
}
