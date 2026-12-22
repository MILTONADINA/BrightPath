import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const STATES = ['trial', 'paid', 'grace', 'read_only', 'restricted'] as const;

export class SchoolStandingDto {
  @ApiProperty({ enum: STATES })
  @IsIn(STATES)
  state!: (typeof STATES)[number];
  @ApiProperty({ minimum: 0, maximum: 366 })
  @IsInt()
  @Min(0)
  @Max(366)
  daysLeft!: number;
  @ApiProperty({ format: 'date-time', maxLength: 40 })
  @IsISO8601()
  @MaxLength(40)
  trialEndsAt!: string;
  @ApiProperty()
  @IsBoolean()
  mayWrite!: boolean;
}
