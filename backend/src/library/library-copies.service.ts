import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { auditLibraryMutation } from './library-audit.helper';
import {
  assertLibraryBookOrganization,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import { RegisterLibraryCopyDto } from './dto/library-copy.dto';
import { LibraryCopyListQueryDto } from './dto/library-cursor-list.dto';
import { listLibraryCopiesPage } from './library-list-pages.helper';

/**
 * US-23.2 / BP-LIBRARY-COPY-REGISTER-001 (FR-012). A copy is an individually
 * identified record: registering one writes the copy, its first custody event
 * and its audit row in one transaction. It never changes the title's counters,
 * so a registration cannot inflate availability. Retirement is a compare-and-set
 * on the custody version and refuses while a loan bound to the copy is open.
 */
@Injectable()
export class LibraryCopiesService {
  constructor(private prisma: PrismaService) {}

  async registerCopy(
    data: RegisterLibraryCopyDto & { organization_id: string },
    tenantId: string,
    actorUserId: string,
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    assertLibraryBookOrganization(scope, data.organization_id);
    const condition = data.condition ?? 'good';
    return this.prisma
      .$transaction(async (tx) => {
        // The title must exist in this tenant and in the acquiring school. A
        // title from another school reads as absent, so no cross-school id leaks.
        const title = await tx.library_titles.findFirst({
          where: {
            id: data.title_id,
            tenant_id: tenantId,
            organization_id: data.organization_id,
          },
        });
        if (!title) throw new NotFoundException('Title not found');
        const duplicate = await tx.library_copies.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: data.organization_id,
            copy_identifier: data.copy_identifier,
          },
          select: { id: true },
        });
        if (duplicate) {
          throw new ConflictException('Copy identifier is already registered');
        }
        const created = await tx.library_copies.create({
          data: {
            tenant_id: tenantId,
            organization_id: data.organization_id,
            title_id: data.title_id,
            copy_identifier: data.copy_identifier,
            condition,
            status: 'available',
            custody_version: 1,
          },
        });
        await tx.library_copy_custody.create({
          data: {
            tenant_id: tenantId,
            copy_id: created.id,
            version: 1,
            event: 'registered',
            condition,
            recorded_by: actorUserId,
          },
        });
        await auditLibraryMutation(tx, {
          tenantId,
          actorUserId,
          schoolId: data.organization_id,
          action: 'CREATE',
          resourceType: 'LibraryCopy',
          resourceId: created.id,
          changes: { operation: 'copy.register' },
        });
        return created;
      })
      .catch((err: unknown) => {
        // Two registrations of one identifier can race past the duplicate read;
        // the unique index decides, and the loser is a conflict, not a 500.
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2002'
        ) {
          throw new ConflictException('Copy identifier is already registered');
        }
        throw err;
      });
  }

  async listCopies(
    tenantId: string,
    actorUserId: string,
    query: LibraryCopyListQueryDto,
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    return listLibraryCopiesPage(this.prisma, tenantId, scope, query);
  }

  async retireCopy(
    id: string,
    expectedVersion: number,
    tenantId: string,
    actorUserId: string,
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    return this.prisma.$transaction(async (tx) => {
      const copy = await tx.library_copies.findFirst({
        where: {
          id,
          tenant_id: tenantId,
          ...requiredOrganizationRecordScopeWhere(scope),
        },
      });
      if (!copy) throw new NotFoundException('Copy not found');
      if (copy.status === 'retired') {
        throw new ConflictException('Copy is already retired');
      }
      if (copy.custody_version !== expectedVersion) {
        throw new ConflictException('Copy custody changed; reload and retry');
      }
      const openLoans = await tx.library_borrowings.count({
        where: { tenant_id: tenantId, copy_id: id, returned_date: null },
      });
      if (openLoans > 0) {
        throw new ConflictException(
          'Copy has an open loan and cannot be retired',
        );
      }
      const nextVersion = expectedVersion + 1;
      const now = new Date();
      const result = await tx.library_copies.updateMany({
        where: {
          id,
          tenant_id: tenantId,
          organization_id: copy.organization_id,
          status: 'available',
          custody_version: expectedVersion,
        },
        data: {
          status: 'retired',
          custody_version: nextVersion,
          retired_at: now,
          updated_at: now,
        },
      });
      if (result.count !== 1) {
        throw new ConflictException('Copy custody changed; reload and retry');
      }
      await tx.library_copy_custody.create({
        data: {
          tenant_id: tenantId,
          copy_id: id,
          version: nextVersion,
          event: 'retired',
          condition: copy.condition,
          recorded_by: actorUserId,
        },
      });
      await auditLibraryMutation(tx, {
        tenantId,
        actorUserId,
        schoolId: copy.organization_id,
        action: 'UPDATE',
        resourceType: 'LibraryCopy',
        resourceId: id,
        changes: { operation: 'copy.retire' },
      });
      return tx.library_copies.findFirst({
        where: { id, tenant_id: tenantId },
      });
    });
  }
}
