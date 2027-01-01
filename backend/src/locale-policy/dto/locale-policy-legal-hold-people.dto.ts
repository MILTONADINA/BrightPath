import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class LocalePolicyHoldPeopleQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  organization_id!: string;

  @ApiProperty({ enum: ['learner', 'staff'] })
  @IsIn(['learner', 'staff'])
  kind!: 'learner' | 'staff';

  @ApiPropertyOptional({ format: 'uuid', description: 'Keyset cursor' })
  @IsOptional()
  @IsUUID('4')
  after?: string;

  @ApiPropertyOptional({ default: 50, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class LocalePolicyHoldPersonDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The subject reference a hold names',
  })
  subject_ref!: string;

  @ApiProperty()
  name!: string;
}

export class LocalePolicyHoldPeoplePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [LocalePolicyHoldPersonDto] })
  data!: LocalePolicyHoldPersonDto[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}
