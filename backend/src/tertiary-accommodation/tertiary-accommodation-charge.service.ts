import { assertChargeable } from './tertiary-stay.helper';
import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockLiveBoardingStudent } from '../boarding/boarding-student-lock.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { isUniqueViolation } from '../finance-adjustments/finance-adjustments-intent.helper';
import { lockFinanceTenantWriter } from '../finance/finance-exact-relation-guard.helper';
import {
  computeDueDate,
  linesTotal,
} from '../finance-collection/obligations/finance-obligation-capture.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { AccommodationChargeDto } from './dto/tertiary-accommodation.dto';
import type { AccommodationChargeViewDto } from './dto/tertiary-accommodation-response.dto';
import type { AccommodationActor } from './tertiary-accommodation.actor';
import {
  accommodationWrite,
  findAllocation,
  recordAccommodationFact,
} from './tertiary-accommodation.helper';
import {
  ACCOMMODATION_INVOICE_LIMIT,
  accommodationInvoiceNumber,
  accommodationInvoices,
} from './tertiary-accommodation-invoice.helper';
import { allocationStudent } from './tertiary-allocation-learner.helper';
import { randomUUID } from 'node:crypto';
import {
  checkCharges,
  writeCharge,
} from '../finance-collection/obligations/finance-obligation-charge.helper';
import { accommodationVersion } from './tertiary-accommodation-version.helper';
import { calendarDay } from './tertiary-accommodation.view';
import { asDate } from './tertiary-residency.helper';

function chargeView(
  allocationId: string,
  invoice: Awaited<ReturnType<typeof writeCharge>>,
): AccommodationChargeViewDto {
  return {
    allocation_id: allocationId,
    invoice_id: invoice.id,
    invoice_number: invoice.invoice_number,
    fee_policy_version_id: invoice.fee_policy_version_id ?? '',
    currency: invoice.currency ?? '',
    total_amount: new Prisma.Decimal(invoice.total_amount).toFixed(2),
    due_date: calendarDay(invoice.due_date) ?? '',
    status: invoice.status,
  };
}

/** Feature 06 FR-016 (J104, O81): the one explicit accommodation charge. */
@Injectable()
export class TertiaryAccommodationChargeService {
  constructor(private readonly prisma: PrismaService) {}

  async charge(
    actor: AccommodationActor,
    allocationId: string,
    dto: AccommodationChargeDto,
  ): Promise<AccommodationChargeViewDto> {
    return accommodationWrite(this.prisma, actor.tenantId, async (tx) => {
      await lockFinanceTenantWriter(tx, actor.tenantId);
      const allocation = await findAllocation(tx, actor, allocationId);
      const schoolId =
        allocation.hostel_rooms.university_hostels.organization_id;
      const studentId = await allocationStudent(
        tx,
        actor.tenantId,
        allocation.student_program_enrollment_id,
      );
      const { live, issued } = await accommodationInvoices(tx, actor.tenantId, {
        allocationId: allocation.id,
        schoolId,
        studentId,
      });
      if (live) {
        if (live.fee_policy_version_id === dto.fee_policy_version_id) {
          return chargeView(allocation.id, live);
        }
        throw new ConflictException(
          'The allocation already has a live accommodation invoice.',
        );
      }
      assertChargeable(allocation);
      if (issued >= ACCOMMODATION_INVOICE_LIMIT) {
        throw new ConflictException(
          'The allocation has reached its invoice limit.',
        );
      }
      // A withdrawn or moved learner is not billed; the row is held locked.
      await lockLiveBoardingStudent(tx, studentId, actor.tenantId, {
        tenantWide: false,
        organizationIds: [schoolId],
      });
      const version = await accommodationVersion(
        tx,
        actor,
        schoolId,
        dto.fee_policy_version_id,
        allocation.semester_id,
      );
      const place = {
        tenantId: actor.tenantId,
        organizationId: schoolId,
        studentId,
        policyId: version.policyId,
        academicYearId: version.academicYearId,
        termId: version.termId,
      };
      const check = await checkCharges(tx, place, version.lines);
      // A stay is one charge, never a subset of the published lines.
      if (check.refusal || check.billed.length) {
        throw new ConflictException(
          check.invoiceNumber
            ? `This period is already billed under invoice ${check.invoiceNumber}; a difference in price is a matter for finance.`
            : 'Finance must resolve the fee overlap before charging this stay.',
        );
      }
      const issueDay = await resolveTenantLocalDate(tx, actor.tenantId);
      const creating = writeCharge(tx, place, {
        intentId: randomUUID(),
        invoiceNumber: accommodationInvoiceNumber(allocation.id, issued + 1),
        lines: check.due,
        total: linesTotal(check.due),
        currency: version.currency,
        issueDate: asDate(issueDay),
        dueDate: asDate(
          computeDueDate(issueDay, version.dueRule, version.dueOffset),
        ),
        versionId: version.id,
        actorId: actor.actorId,
      });
      const invoice = await creating.catch((error: unknown) => {
        if (!isUniqueViolation(error)) throw error;
        throw new ConflictException(
          'The accommodation invoice number of this allocation is already in use; finance must resolve it.',
        );
      });
      await recordAccommodationFact(tx, actor, {
        schoolId,
        action: 'tertiary.hostel_allocation.charged',
        resourceType: 'HostelAllocation',
        resourceId: allocation.id,
      });
      return chargeView(allocation.id, invoice);
    });
  }
}
