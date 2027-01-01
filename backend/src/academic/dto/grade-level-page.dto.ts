import {
  ApiOkResponse,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { AcademicListPageQueryDto } from './academic-list-page.dto';

/** The grade-level list's page, optionally narrowed to one school. */
export class GradeLevelListQueryDto extends AcademicListPageQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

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
