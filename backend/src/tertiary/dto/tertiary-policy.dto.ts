import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsObject, IsOptional } from 'class-validator';
import { TERTIARY_POLICY_KINDS } from '../tertiary-policy.helper';
import { TertiaryIntentDto, TertiaryPageQueryDto } from './tertiary-base.dto';

export class TertiaryPublishPolicyDto extends TertiaryIntentDto {
  @ApiProperty({ enum: TERTIARY_POLICY_KINDS })
  @IsIn([...TERTIARY_POLICY_KINDS])
  policy_kind!: (typeof TERTIARY_POLICY_KINDS)[number];

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description:
      'Approved policy values; shape depends on policy_kind and has no default',
  })
  @IsObject()
  body!: Record<string, unknown>;
}

export class TertiaryPolicyListQueryDto extends TertiaryPageQueryDto {
  @ApiPropertyOptional({ enum: TERTIARY_POLICY_KINDS })
  @IsOptional()
  @IsIn([...TERTIARY_POLICY_KINDS])
  policy_kind?: (typeof TERTIARY_POLICY_KINDS)[number];
}

export class TertiaryPolicyView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: TERTIARY_POLICY_KINDS }) policy_kind!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ enum: ['published', 'superseded'] }) status!: string;
  @ApiProperty({ type: 'object', additionalProperties: true }) body!: Record<
    string,
    unknown
  >;
  @ApiProperty() replayed!: boolean;
}
