/** Feature 55 GR-13: the one publication that can say its bytes are unconfirmed. */
import { ApiPropertyOptional } from '@nestjs/swagger';
import { GovernedViewDto } from '../../../release-control/governed/governed.responses';

export class EvidenceHoldPublicationDto extends GovernedViewDto {
  @ApiPropertyOptional({
    description:
      'Present and true when the hold stands on bytes nothing confirmed',
  })
  bytesUnverified?: boolean;
}
