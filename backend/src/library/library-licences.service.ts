import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { auditLibraryMutation } from './library-audit.helper';
import {
  assertLibraryBookOrganization,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import { lockLicence } from './library-licence-lock.helper';
import {
  ChangeLibraryLicenceDto,
  RegisterLibraryLicenceDto,
} from './dto/library-licence.dto';
import { LibraryCursorListQueryDto } from './dto/library-cursor-list.dto';
import { listLibraryLicencesPage } from './library-list-pages.helper';

/**
 * US-23.3 / BP-LIBRARY-LICENCE-REGISTER-001 (FR-016). A digital seat is granted
 * only on an active licence with a free concurrent seat, inside a transaction
 * that locks the licence row. Release is never refused for expiry: a licence that
 * has expired or is exhausted still completes returns and reconciliations.
 */
@Injectable()
export class LibraryLicencesService {
  constructor(private prisma: PrismaService) {}

  async registerLicence(
    data: RegisterLibraryLicenceDto & { organization_id: string },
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
    return this.prisma
      .$transaction(async (tx) => {
        const created = await tx.library_licences.create({
          data: {
            tenant_id: tenantId,
            organization_id: data.organization_id,
            entitlement_ref: data.entitlement_ref,
            concurrency_limit: data.concurrency_limit,
            expires_at: new Date(data.expires_at),
          },
        });
        await auditLibraryMutation(tx, {
          tenantId,
          actorUserId,
          schoolId: data.organization_id,
          action: 'CREATE',
          resourceType: 'LibraryLicence',
          resourceId: created.id,
          changes: { operation: 'licence.register' },
        });
        return created;
      })
      .catch((err: unknown) => {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2002'
        ) {
          throw new ConflictException('Entitlement is already registered');
        }
        throw err;
      });
  }

  async listLicences(
    tenantId: string,
    actorUserId: string,
    query: LibraryCursorListQueryDto,
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    return listLibraryLicencesPage(this.prisma, tenantId, scope, query);
  }

  async changeLicence(
    id: string,
    tenantId: string,
    actorUserId: string,
    data: ChangeLibraryLicenceDto,
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    return this.prisma.$transaction(async (tx) => {
      const licence = await lockLicence(tx, id, tenantId, scope);
      if (licence.version !== data.expected_version) {
        throw new ConflictException('Licence changed; reload and retry');
      }
      if (data.concurrency_limit !== undefined) {
        const seated = await tx.library_licence_seats.count({
          where: { tenant_id: tenantId, licence_id: id, released_at: null },
        });
        if (data.concurrency_limit < seated) {
          throw new ConflictException(
            'Concurrency limit is below active seats',
          );
        }
      }
      const result = await tx.library_licences.updateMany({
        where: {
          id,
          tenant_id: tenantId,
          version: data.expected_version,
        },
        data: {
          concurrency_limit: data.concurrency_limit,
          expires_at:
            data.expires_at !== undefined
              ? new Date(data.expires_at)
              : undefined,
          version: data.expected_version + 1,
          updated_at: new Date(),
        },
      });
      if (result.count !== 1) {
        throw new ConflictException('Licence changed; reload and retry');
      }
      await auditLibraryMutation(tx, {
        tenantId,
        actorUserId,
        schoolId: licence.organization_id,
        action: 'UPDATE',
        resourceType: 'LibraryLicence',
        resourceId: id,
        changes: { operation: 'licence.change' },
      });
      return tx.library_licences.findFirst({
        where: { id, tenant_id: tenantId },
      });
    });
  }
}
