/** Feature 55 GR-07 wire shapes; GR-13 for the flag on a publication. */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  GovernedPageDto,
  GovernedViewDto,
} from '../../../release-control/governed/governed.responses';

export class EvidenceHoldContentDto {
  @ApiProperty({ enum: ['PLACE', 'RELEASE'] })
  action!: 'PLACE' | 'RELEASE';

  @ApiProperty({
    enum: ['file_object', 'file_record', 'conversation_message'],
  })
  targetType!: 'file_object' | 'file_record' | 'conversation_message';

  @ApiProperty({ format: 'uuid' })
  targetId!: string;

  @ApiProperty()
  holdRef!: string;

  @ApiProperty()
  purpose!: string;

  @ApiProperty()
  legalHold!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expiresAt!: string | null;
}

export class EvidenceHoldViewDto extends GovernedViewDto {
  @ApiProperty({ type: () => EvidenceHoldContentDto })
  content!: EvidenceHoldContentDto;
}

export class EvidenceHoldPublicationDto extends EvidenceHoldViewDto {
  @ApiPropertyOptional({
    description:
      'Present and true when the hold stands on bytes nothing confirmed',
  })
  bytesUnverified?: boolean;
}

export class EvidenceHoldPageDto extends GovernedPageDto {
  @ApiProperty({ type: () => [EvidenceHoldViewDto], maxItems: 100 })
  items!: EvidenceHoldViewDto[];
}
