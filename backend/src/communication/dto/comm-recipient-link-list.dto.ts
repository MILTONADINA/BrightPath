import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import {
  CommKeysetPageDto,
  CommKeysetQueryDto,
} from '../audiences/comm-keyset.helper';

export class RecipientLinkListQueryDto extends CommKeysetQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class RecipientLinkListItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() learner_name!: string;
  @ApiProperty() guardian_name!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty() state!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  effective_from!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: Date | null;
  @ApiProperty() version!: number;
}

export class RecipientLinkListPageDto extends CommKeysetPageDto {
  @ApiProperty({ type: [RecipientLinkListItemDto] })
  items!: RecipientLinkListItemDto[];
}
