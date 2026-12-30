import { ApiProperty } from '@nestjs/swagger';
import { LIST_CURSOR_RESPONSE_DESCRIPTION } from '../../common/bound-list-cursor.helper';

export class UniversityOwnResearchProjectDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) title!: string;
  @ApiProperty({ type: String, nullable: true }) status!: string | null;
}

export class UniversityOwnResearchProjectPageDto {
  @ApiProperty({ type: [UniversityOwnResearchProjectDto], maxItems: 100 })
  items!: UniversityOwnResearchProjectDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({
    type: String,
    nullable: true,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  next_cursor!: string | null;
}
