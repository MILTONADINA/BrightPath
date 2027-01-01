import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, IsUUID, Length, Max, Min } from 'class-validator';
import {
  CommKeysetPageDto,
  CommKeysetQueryDto,
} from '../audiences/comm-keyset.helper';

export class CommExportSchoolQueryDto extends CommKeysetQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class RequestCommExportDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  audience_ref!: string;

  @ApiProperty({ minLength: 10, maxLength: 500 })
  @IsString()
  @Length(10, 500)
  reason!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class ApproveCommExportDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'The version of the request that was read' })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;
}

export class CommExportDto {
  @ApiProperty() id!: string;
  @ApiProperty() audience_ref!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() state!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ description: 'The caller asked for it' }) mine!: boolean;
  @ApiProperty() created_at!: Date;
  @ApiProperty({ type: Number, nullable: true }) message_count!: number | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expires_at!: Date | null;
}

export class CommExportPageDto extends CommKeysetPageDto {
  @ApiProperty({ type: [CommExportDto] })
  items!: CommExportDto[];
}

export class CommExportMessageDto {
  @ApiProperty() id!: string;
  @ApiProperty({ type: String, nullable: true }) sender_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  written_at!: Date | null;
  @ApiProperty({
    description: 'Empty when the message was withdrawn or changed',
  })
  content!: string;
  @ApiProperty() withheld!: boolean;
}

export class CommExportContentDto extends CommKeysetPageDto {
  @ApiProperty() completeness!: string;
  @ApiProperty({ type: [CommExportMessageDto] })
  items!: CommExportMessageDto[];
}

export class CommExportAudienceDto {
  @ApiProperty() id!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty({ type: String, nullable: true })
  conversation_title!: string | null;
}

export class CommExportAudiencePageDto extends CommKeysetPageDto {
  @ApiProperty({ type: [CommExportAudienceDto] })
  items!: CommExportAudienceDto[];
}
