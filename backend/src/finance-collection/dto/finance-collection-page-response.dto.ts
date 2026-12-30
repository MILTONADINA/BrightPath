import { ApiProperty } from '@nestjs/swagger';
import { FinanceDisputeResponseDto } from './finance-dispute.dto';
import { FinanceWaiverResponseDto } from './finance-waiver.dto';

/**
 * FR-002 bounded cursor pages of disputes and waivers (INV-CONTRACT-023), as
 * `listDisputes` / `listWaivers` return them: the mapped rows, the cursor of
 * the last row (null on the last page) and the declared completeness.
 */

/** GET /finance/disputes. */
export class FinanceDisputePageDto {
  @ApiProperty({ type: [FinanceDisputeResponseDto] })
  data!: FinanceDisputeResponseDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ type: Boolean, description: 'True on the last page' })
  complete!: boolean;
}

/** GET /finance/waivers. */
export class FinanceWaiverPageDto {
  @ApiProperty({ type: [FinanceWaiverResponseDto] })
  data!: FinanceWaiverResponseDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ type: Boolean, description: 'True on the last page' })
  complete!: boolean;
}
