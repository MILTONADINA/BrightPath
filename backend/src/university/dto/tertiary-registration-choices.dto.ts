import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export const REGISTRATION_CHOICE_KINDS = [
  'learners',
  'academic-years',
  'offerings',
] as const;
export type RegistrationChoiceKind = (typeof REGISTRATION_CHOICE_KINDS)[number];

export class RegistrationChoicesQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  schoolId!: string;

  @ApiProperty({ enum: REGISTRATION_CHOICE_KINDS })
  @IsIn(REGISTRATION_CHOICE_KINDS)
  kind!: RegistrationChoiceKind;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Required for offerings',
  })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 10000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  page?: number;
}

export class RegistrationChoiceDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  label!: string;

  @ApiPropertyOptional({ description: 'Offerings only' })
  semester?: number;
}

export class RegistrationChoicesDto {
  @ApiProperty({ type: [RegistrationChoiceDto] })
  items!: RegistrationChoiceDto[];

  @ApiProperty()
  page!: number;

  @ApiProperty()
  hasMore!: boolean;
}
