import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveTenantCalendarDateInput,
  resolveTenantLocalDate,
} from '../common/tenant-timezone.util';
import { CommitCopyLoanDto } from './dto/library-loan.dto';
import { commitLibraryCopyLoan } from './library-copy-loan.helper';

/**
 * FR-017 / BP-LIBRARY-LOAN-001. The copy-bound loan commit: the server stamps the
 * loan date in the tenant's timezone and resolves the due calendar date into the
 * same instant the prototype loan uses, then delegates the one transaction.
 */
@Injectable()
export class LibraryCopyLoansService {
  constructor(private prisma: PrismaService) {}

  async commitCopyLoan(
    data: CommitCopyLoanDto,
    tenantId: string,
    actorUserId: string,
  ) {
    const borrowedDate = await resolveTenantLocalDate(this.prisma, tenantId);
    const dueDate = await resolveTenantCalendarDateInput(
      this.prisma,
      tenantId,
      data.due_date,
    );
    return commitLibraryCopyLoan(this.prisma, {
      copyId: data.copy_id,
      borrowerId: data.borrower_id,
      borrowerType: data.borrower_type,
      dueDate,
      borrowedDate,
      expectedVersion: data.expected_version,
      intentId: data.intent_id,
      reservationId: data.reservation_id,
      tenantId,
      actorUserId,
    });
  }
}
