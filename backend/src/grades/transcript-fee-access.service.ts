import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  MoneyError,
  addSameCurrency,
  decideAccessForRight,
  type AccessDecision,
  type MoneyAmount,
} from './transcript-fee-obligation.helper';
import { transcriptRequestSchoolWhere } from './transcript-request-scope.helper';

/** Most transcript requests one student total will read (paginated cap). */
const MAX_TOTAL_REQUESTS = 100;

/**
 * FR-020 / US-90.10: reads fee obligations for access decisions and totals. A fee
 * never denies a protected right (decideAccessForRight). Totals sum only same-currency
 * current obligations; a currency mismatch is refused (addSameCurrency). No payment
 * settlement is modelled, so an obligation that is recorded is reported outstanding.
 */
@Injectable()
export class TranscriptFeeAccessService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Access decision for one transcript request's retrieval, scoped to the
   * tenant and the caller's schools (INV-TENANCY-013).
   */
  async decideRetrievalAccess(
    requestId: string,
    tenantId: string,
    userId: string,
    protectedRight: boolean,
  ): Promise<AccessDecision & { request_id: string }> {
    const request = await this.prisma.transcript_requests.findFirst({
      where: {
        id: requestId,
        ...(await transcriptRequestSchoolWhere(this.prisma, tenantId, userId)),
      },
      select: { id: true },
    });
    if (!request) throw new NotFoundException('Transcript request not found');
    const outstanding = await this.prisma.transcript_fee_obligations.findFirst({
      where: { tenant_id: tenantId, request_id: requestId },
      select: { id: true },
    });
    return {
      request_id: requestId,
      ...decideAccessForRight({
        protected_right: protectedRight,
        fee_status: outstanding ? 'outstanding' : 'settled',
      }),
    };
  }

  /**
   * Total of the current obligation for each of a student's requests. Refuses a
   * mix of currencies; nothing is summed across currencies. Only requests in the
   * caller's schools count (INV-TENANCY-013), so a sibling-school student totals
   * nothing.
   */
  async totalCurrentObligations(
    studentId: string,
    tenantId: string,
    userId: string,
  ) {
    const requests = await this.prisma.transcript_requests.findMany({
      where: {
        ...(await transcriptRequestSchoolWhere(this.prisma, tenantId, userId)),
        student_id: studentId,
      },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: MAX_TOTAL_REQUESTS + 1,
    });
    if (requests.length > MAX_TOTAL_REQUESTS) {
      throw new UnprocessableEntityException({
        code: 'TRANSCRIPT.FEE.TOTAL_TOO_LARGE',
        message: `a student total covers at most ${MAX_TOTAL_REQUESTS} requests`,
      });
    }
    if (requests.length === 0) {
      return { currency: null, amount: null, request_count: 0 };
    }
    const rows = await this.prisma.transcript_fee_obligations.findMany({
      where: {
        tenant_id: tenantId,
        request_id: { in: requests.map((request) => request.id) },
      },
      orderBy: [{ request_id: 'asc' }, { schedule_version: 'desc' }],
      // Only the newest schedule per request is used: one row per request.
      distinct: ['request_id'],
      take: requests.length,
    });
    const current = new Map<string, (typeof rows)[number]>();
    for (const row of rows) {
      if (!current.has(row.request_id)) current.set(row.request_id, row);
    }
    try {
      let total: MoneyAmount | null = null;
      for (const row of current.values()) {
        const amount = { amount: row.amount, currency: row.currency };
        total = total ? addSameCurrency(total, amount) : amount;
      }
      return {
        currency: total?.currency ?? null,
        amount: total?.amount ?? null,
        request_count: current.size,
      };
    } catch (error) {
      if (error instanceof MoneyError) {
        throw new UnprocessableEntityException({
          code: error.code,
          message: error.message,
        });
      }
      throw error;
    }
  }
}
