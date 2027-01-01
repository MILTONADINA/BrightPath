import { ApiProperty } from '@nestjs/swagger';
import { LiveKeysetModeDto } from '../../common/dto/keyset-list-mode.dto';
import { StudentOutstandingInvoiceResponseDto } from './student-outstanding-invoice-response.dto';

export class StudentOutstandingInvoicePageMetaResponseDto {
  @ApiProperty({ minimum: 0 }) total!: number;
  @ApiProperty({ minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

/** GET /finance/students/:studentId/invoices/unpaid: one keyset page. */
export class StudentOutstandingInvoicePageResponseDto extends LiveKeysetModeDto {
  @ApiProperty({
    type: [StudentOutstandingInvoiceResponseDto],
    maxItems: 100,
  })
  data!: StudentOutstandingInvoiceResponseDto[];
  @ApiProperty({ type: StudentOutstandingInvoicePageMetaResponseDto })
  meta!: StudentOutstandingInvoicePageMetaResponseDto;
}
