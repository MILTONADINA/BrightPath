import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockLiveBoardingStudent } from '../boarding/boarding-student-lock.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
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

/** The allocation's live learner of the hostel's school, row locked. */
async function billedStudent(
  tx: Tx,
  tenantId: string,
  schoolId: string,
  enrolmentId: string,
): Promise<string> {
  const enrolment = await tx.student_program_enrollments.findFirst({
    where: { id: enrolmentId, tenant_id: tenantId },
    select: { student_id: true },
  });
  if (!enrolment) {
    throw new NotFoundException('Programme enrolment not found');
  }
  await lockLiveBoardingStudent(tx, enrolment.student_id, tenantId, {
    tenantWide: false,
    organizationIds: [schoolId],
  });
  return enrolment.student_id;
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
      const { live, issued } = await accommodationInvoices(
        tx,
        actor.tenantId,
        allocation.id,
      );
      if (live) {
        if (live.fee_policy_version_id === dto.fee_policy_version_id) {
          return chargeView(allocation.id, live);
        }
        throw new ConflictException(
          'The allocation already has a live accommodation invoice.',
        );
      }
      if (allocation.status === 'cancelled') {
        throw new ConflictException(
          'A cancelled allocation cannot be charged.',
        );
      }
      if (issued >= ACCOMMODATION_INVOICE_LIMIT) {
        throw new ConflictException(
          'The allocation has reached its invoice limit.',
        );
      }
      const studentId = await billedStudent(
        tx,
        actor.tenantId,
        schoolId,
        allocation.student_program_enrollment_id,
      );
      const version = await accommodationVersion(
        tx,
        actor,
        schoolId,
        dto.fee_policy_version_id,
        allocation.semester_id,
      );
      const issueDay = await resolveTenantLocalDate(tx, actor.tenantId);
      const total = linesTotal(version.lines);
      const invoice = await tx.invoices.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: schoolId,
          invoice_number: accommodationInvoiceNumber(allocation.id, issued + 1),
          student_id: studentId,
          academic_year_id: version.academicYearId,
          term_id: null,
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
              quantity: 1,
              unit_price: new Prisma.Decimal(line.amount),
              amount: new Prisma.Decimal(line.amount),
            })),
          },
        },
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
