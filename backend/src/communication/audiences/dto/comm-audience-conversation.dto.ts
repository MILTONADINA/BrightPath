import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { CommKeysetPageDto, CommKeysetQueryDto } from '../comm-keyset.helper';

export class CommAudienceConversationQueryDto extends CommKeysetQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class CommAudienceConversationDto {
  @ApiProperty() id!: string;
  @ApiProperty({ type: String, nullable: true })
  title!: string | null;
  @ApiProperty() member_count!: number;
}

export class CommAudienceConversationPageDto extends CommKeysetPageDto {
  @ApiProperty({ type: [CommAudienceConversationDto] })
  items!: CommAudienceConversationDto[];
}
