import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { Prisma } from '@prisma/client';
import { libraryPageArgs, toLibraryPage } from './library-page.helper';
import type { LibraryPageQueryDto } from './dto/library-list-query.dto';
import { toCursorPage } from '../common/keyset-pagination.helper';
import { libraryCursorArgs } from './library-cursor-scope.helper';
import {
  libraryFineOrganizationWhere,
  libraryRecordScopeWhere,
  resolveLibraryActorScope,
  resolveLibraryCapabilityScope,
} from './library-organization-scope.helper';
import {
  cancelLibraryReservation,
  expireLibraryReservations,
  reserveLibraryTarget,
  viewLibraryReservation,
} from './library-reservation-cancel.helper';
import {
  commitLibraryLoan,
  recordLibraryReturn,
} from './library-return.helper';
import {
  LIBRARY_FINE_LEDGER,
  UnavailableLibraryFineLedger,
  assessLibraryFine,
  decideLibraryFineAppeal,
  fileLibraryFineAppeal,
  type LibraryFineLedgerPort,
} from './library-fine-transitions.helper';
import {
  recordLibraryLoss,
  reviewLibraryLoss,
  type LibraryActor,
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
} from './library.helper';
import type {
  AssessLibraryFineDto,
  CommitLibraryLoanDto,
  CreateReservationDto,
  DecideLibraryFineAppealDto,
  FileLibraryFineAppealDto,
  ListLibraryReservationsQueryDto,
  RecordLibraryLossDto,
  RecordLibraryReturnDto,
  ReviewLibraryLossDto,
} from './dto/library.dto';

@Injectable()
export class LibraryCirculationService {
  private readonly ledger: LibraryFineLedgerPort;

  constructor(
    private prisma: PrismaService,
    @Optional()
    @Inject(LIBRARY_FINE_LEDGER)
    ledger?: LibraryFineLedgerPort,
  ) {
    this.ledger = ledger ?? new UnavailableLibraryFineLedger();
  }

  // ========== RESERVATIONS (copy / licence claims) ==========
  reserve(actor: LibraryActor, dto: CreateReservationDto) {
    return reserveLibraryTarget(this.prisma, actor, dto);
  }
  cancelReservation(actor: LibraryActor, id: string, intentId: string) {
    return cancelLibraryReservation(this.prisma, actor, id, intentId);
  }
  expireReservations(now?: Date, limit?: number) {
    return expireLibraryReservations(this.prisma, now, limit);
  }

  /** Keyset-paged (max 100) desk list of the school's claims, newest first. */
  findReservations(
    tenantId: string,
    actorUserId: string,
    query: ListLibraryReservationsQueryDto = {},
  ) {
    return requireAppliedSchema(
      LIBRARY_FEATURE,
      LIBRARY_MIGRATION,
      async () => {
        // The desk set (administrator, librarian): the same roles that commit a loan.
        const scope = await resolveLibraryCapabilityScope(
          this.prisma,
          tenantId,
          actorUserId,
          'library.loan.commit',
        );
        const limit = query.limit ?? 25;
        const where: Prisma.library_reservationsWhereInput = {
          tenant_id: tenantId,
          target_kind: { not: null },
          ...libraryRecordScopeWhere<Prisma.library_reservationsWhereInput>(
            scope,
          ),
          ...(query.studentId !== undefined
            ? { student_id: query.studentId }
            : {}),
        };
        // The page's own predicate also bounds the cursor row.
        const cursorArgs = await libraryCursorArgs(query.cursor, (id) =>
          this.prisma.library_reservations.count({ where: { ...where, id } }),
        );
        const rows = await this.prisma.library_reservations.findMany({
          where,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          take: limit + 1,
          ...cursorArgs,
        });
        const total = await this.prisma.library_reservations.count({ where });
        const page = toCursorPage(rows, limit, total);
        return {
          success: true as const,
          data: page.data.map(viewLibraryReservation),
          meta: page.meta,
        };
      },
    );
  }

  // ========== LOANS, RETURNS, LOSSES ==========
  commitLoan(actor: LibraryActor, dto: CommitLibraryLoanDto) {
    return commitLibraryLoan(this.prisma, actor, dto);
  }
  recordReturn(actor: LibraryActor, id: string, dto: RecordLibraryReturnDto) {
    return recordLibraryReturn(this.prisma, actor, id, dto);
  }
  recordLoss(actor: LibraryActor, dto: RecordLibraryLossDto) {
    return recordLibraryLoss(this.prisma, actor, dto);
  }
  reviewLoss(actor: LibraryActor, id: string, dto: ReviewLibraryLossDto) {
    return reviewLibraryLoss(this.prisma, actor, id, dto);
  }

  // ========== FINES (policy-versioned obligations and appeals) ==========
  assessFine(actor: LibraryActor, dto: AssessLibraryFineDto) {
    return assessLibraryFine(this.prisma, this.ledger, actor, dto);
  }
  fileAppeal(actor: LibraryActor, id: string, dto: FileLibraryFineAppealDto) {
    return fileLibraryFineAppeal(this.prisma, this.ledger, actor, id, dto);
  }
  decideAppeal(
    actor: LibraryActor,
    id: string,
    dto: DecideLibraryFineAppealDto,
  ) {
    return decideLibraryFineAppeal(this.prisma, this.ledger, actor, id, dto);
  }

  async findFines(
    tenantId: string,
    actorUserId: string,
    filters: LibraryPageQueryDto & {
      studentId?: string;
      status?: 'pending' | 'paid' | 'waived';
    } = {},
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    const where: Prisma.library_finesWhereInput = {
      tenant_id: tenantId,
      ...libraryFineOrganizationWhere(scope),
    };
    // '' is a filter that matches nothing, never an absent one.
    if (filters?.status !== undefined) where.status = filters.status;
    if (filters?.studentId !== undefined) where.student_id = filters.studentId;
    const { skip, take } = libraryPageArgs(filters);
    const rows = await this.prisma.library_fines.findMany({
      where,
      include: { library_borrowings: { include: { library_books: true } } },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip,
      take,
    });
    return toLibraryPage(rows, filters);
  }
}
