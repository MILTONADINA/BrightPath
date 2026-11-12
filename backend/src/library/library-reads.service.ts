import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { LibraryCursorListQueryDto } from './dto/library-cursor-list.dto';
import type {
  LibraryAllocationListQueryDto,
  LibraryDeskLoanListQueryDto,
  LibraryFineAppealListQueryDto,
  LibraryLossListQueryDto,
} from './dto/library-reads.dto';
import {
  getLossRecord,
  listAllocationsPage,
  listCopyCustodyPage,
  listDeskLoansPage,
  listLossesPage,
  resolveLibraryReadScope,
} from './library-custody-reads.helper';
import {
  listFineAppealsPage,
  listFineObligationsPage,
} from './library-fine-reads.helper';

/**
 * FR-006 read routes the library screens need. Each call first derives the
 * tenant and the one leaf school from the verified principal; the helpers
 * predicate both on every query and answer the uniform 404 outside them.
 */
@Injectable()
export class LibraryReadsService {
  constructor(private readonly prisma: PrismaService) {}

  private scope(tenantId: string, actorUserId: string) {
    return resolveLibraryReadScope(this.prisma, tenantId, actorUserId);
  }

  async copyCustody(
    copyId: string,
    query: LibraryCursorListQueryDto,
    tenantId: string,
    actorUserId: string,
  ) {
    const scope = await this.scope(tenantId, actorUserId);
    return listCopyCustodyPage(this.prisma, scope, copyId, query);
  }

  async losses(
    query: LibraryLossListQueryDto,
    tenantId: string,
    actorUserId: string,
  ) {
    const scope = await this.scope(tenantId, actorUserId);
    return listLossesPage(this.prisma, scope, query);
  }

  async loss(lossId: string, tenantId: string, actorUserId: string) {
    const scope = await this.scope(tenantId, actorUserId);
    return getLossRecord(this.prisma, scope, lossId);
  }

  async fineObligations(
    query: LibraryCursorListQueryDto,
    tenantId: string,
    actorUserId: string,
  ) {
    const scope = await this.scope(tenantId, actorUserId);
    return listFineObligationsPage(this.prisma, scope, query);
  }

  async fineAppeals(
    query: LibraryFineAppealListQueryDto,
    tenantId: string,
    actorUserId: string,
  ) {
    const scope = await this.scope(tenantId, actorUserId);
    return listFineAppealsPage(this.prisma, scope, query);
  }

  async allocations(
    query: LibraryAllocationListQueryDto,
    tenantId: string,
    actorUserId: string,
  ) {
    const scope = await this.scope(tenantId, actorUserId);
    return listAllocationsPage(this.prisma, scope, query);
  }

  async deskLoans(
    query: LibraryDeskLoanListQueryDto,
    tenantId: string,
    actorUserId: string,
  ) {
    const scope = await this.scope(tenantId, actorUserId);
    return listDeskLoansPage(this.prisma, scope, query);
  }
}
