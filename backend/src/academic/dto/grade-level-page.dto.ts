import { ApiOkResponse, ApiProperty } from '@nestjs/swagger';

/** One LIVE_KEYSET page of grade levels (INV-VERIFY-202). */
export class GradeLevelPageDto {
  @ApiProperty({ type: 'array', items: { type: 'object' }, maxItems: 100 })
  data!: object[];

  @ApiProperty({ type: 'object', additionalProperties: true })
  meta!: object;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

export const ApiGradeLevelPageOk = () =>
  ApiOkResponse({ type: GradeLevelPageDto });
