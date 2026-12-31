import { ApiProperty } from '@nestjs/swagger';
import {
  AssessmentDefinitionVersionDto,
  AssessmentPolicyVersionDto,
} from './academic-structure.dto';

/**
 * Keyset pages of the assessment policy and definition reads
 * (INV-CONTRACT-023): `keysetPage` (academic-structure.helper.ts) with the
 * items mapped by `toPolicyVersionDto` / `toDefinitionVersionDto`.
 */
export class AssessmentPolicyVersionPageDto {
  @ApiProperty({ type: [AssessmentPolicyVersionDto] })
  items!: AssessmentPolicyVersionDto[];
  @ApiProperty({ type: Boolean }) has_more!: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Version number of the last item; null on the last page',
  })
  next_cursor!: string | null;
}

export class AssessmentDefinitionVersionPageDto {
  @ApiProperty({ type: [AssessmentDefinitionVersionDto] })
  items!: AssessmentDefinitionVersionDto[];
  @ApiProperty({ type: Boolean }) has_more!: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Definition id (list) or version number (history) of the last item; null on the last page',
  })
  next_cursor!: string | null;
}

/** The definition list states its paging mode (INV-VERIFY-202). */
export class AssessmentDefinitionListPageDto extends AssessmentDefinitionVersionPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
