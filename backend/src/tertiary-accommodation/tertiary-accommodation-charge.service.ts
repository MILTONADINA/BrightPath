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
import { assertPeriodUnbilled } from './tertiary-accommodation-billed.helper';
import { accommodationVersion } from './tertiary-accommodation-version.helper';
import { calendarDay } from './tertiary-accommodation.view';
import { asDate } from './tertiary-residency.helper';

type Tx = Prisma.TransactionClient;

function chargeView(
  allocationId: string,
  invoice: Prisma.invoicesGetPayload<object>,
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
      await assertPeriodUnbilled(
        tx,
        {
          tenantId: actor.tenantId,
          organizationId: schoolId,
          studentId,
          policyId: version.policyId,
          academicYearId: version.academicYearId,
          termId: version.termId,
        },
        version.lines,
      );
      const issueDay = await resolveTenantLocalDate(tx, actor.tenantId);
      const total = linesTotal(version.lines);
      // Numbers are single per tenant, so a row this allocation cannot see
      // still holds its number.
      const creating = tx.invoices.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: schoolId,
          invoice_number: accommodationInvoiceNumber(allocation.id, issued + 1),
          student_id: studentId,
          academic_year_id: version.academicYearId,
          term_id: version.termId,
          issue_date: asDate(issueDay),
          issued_date: asDate(issueDay),
          due_date: asDate(
            computeDueDate(issueDay, version.dueRule, version.dueOffset),
          ),
          subtotal: total,
          discount_amount: new Prisma.Decimal(0),
          total_amount: total,
          amount_paid: new Prisma.Decimal(0),
          balance: total,
          status: 'pending',
          currency: version.currency,
          fee_policy_version_id: version.id,
          created_by: actor.actorId,
          invoiceItems: {
            create: version.lines.map((line) => ({
              tenant_id: actor.tenantId,
              description: line.name,
              fee_structure_id: line.fee_structure_id,
              source_fee_item_id: line.fee_item_id,
              quantity: 1,
              unit_price: new Prisma.Decimal(line.amount),
              amount: new Prisma.Decimal(line.amount),
            })),
          },
        },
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
