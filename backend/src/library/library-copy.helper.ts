import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  decideCustodyTransition,
  normalizeCopyIdentifier,
  planCopyRegistration,
  planCopyRetirement,
  type LibraryCustodyState,
} from '../common/graph-library-policy-helper';
import {
  libraryRecordScopeWhere,
  resolveLibraryCapabilityScope,
  resolveLibraryWriteOrganization,
} from './library-organization-scope.helper';
import type {
  RegisterLibraryCopyDto,
  RetireLibraryCopyDto,
} from './dto/library.dto';
import {
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
  LibraryActor,
  LibraryClient,
  appendLibraryAudit,
  assertLibraryActor,
  isUniqueViolation,
  libraryConflict,
  libraryIntent,
  libraryLost,
  libraryNotFound,
  libraryOk,
  runLibraryIntent,
} from './library-core.helper';
import {
  appendTransition,
  casCopyTransition,
  recordCustodyConflict,
} from './library-custody.helper';
import { viewLibraryCopy } from './library-views.helper';

// ---------------------------------------------------------------------------
// Copies (BP-LIBRARY-COPY-REGISTER-001).
// ---------------------------------------------------------------------------

function copyNotFound(): NotFoundException {
  return new NotFoundException('Copy not found');
}

function readCopy(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const row = await client.library_copies.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!row) throw copyNotFound();
    return viewLibraryCopy(row);
  });
}

export function registerLibraryCopy(
  prisma: PrismaService,
  actor: LibraryActor,
  dto: RegisterLibraryCopyDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const organizationId = await resolveLibraryWriteOrganization(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.copy.write',
      dto.organization_id,
    );
    const identifier = normalizeCopyIdentifier(dto.copy_identifier);
    if (identifier === null) {
      throw new BadRequestException({
        code: 'LIBRARY.COPY.IDENTIFIER_INVALID',
        message: 'A copy identifier uses letters, digits and . _ / - only.',
      });
    }
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    const intent = libraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.copy.register',
        input: {
          title_id: dto.title_id,
          identifier,
          condition: dto.condition,
          shelf: dto.shelf_location,
        },
      },
      (client, id) => readCopy(client, actor.tenantId, organizationId, id),
    );
    // A retry returns the copy it created, not a duplicate-identifier refusal.
    const first = await intent.replay();
    if (first !== null) return first;
    // The title is looked up inside the caller's school only: a sibling-school
    // title is indistinguishable from a missing one (uniform not-found).
    const title = await prisma.library_titles.findFirst({
      where: {
        id: dto.title_id,
        tenant_id: actor.tenantId,
        organization_id: organizationId,
      },
      select: { organization_id: true },
    });
    const existing = await prisma.library_copies.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: organizationId,
        copy_identifier: identifier,
      },
      select: { id: true },
    });
    const plan = planCopyRegistration({
      callerOrganizationId: organizationId,
      requestedOrganizationId: dto.organization_id,
      titleOrganizationId: title?.organization_id ?? null,
      identifier,
      existingIdentifiers: new Set(existing ? [identifier] : []),
    });
    if (!plan.ok) {
      if (plan.reason === 'DUPLICATE_IDENTIFIER')
        throw duplicateCopyIdentifier();
      throw libraryNotFound('library.copy.register', actor, 'Title not found');
    }
    try {
      return await intent.run(async (tx) => {
        const row = await tx.library_copies.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            title_id: dto.title_id,
            copy_identifier: identifier,
            condition: dto.condition ?? 'good',
            shelf_location: dto.shelf_location,
            custody_state: 'AVAILABLE',
            version: 1,
            created_by: actor.userId,
          },
        });
        await appendTransition(tx, ctx, {
          targetKind: 'COPY',
          targetId: row.id,
          event: 'REGISTER',
          from: null,
          to: 'AVAILABLE',
          expectedVersion: null,
          resultingVersion: 1,
        });
        await appendLibraryAudit(
          tx,
          ctx,
          'library.copy.registered',
          'library_copy',
          row.id,
        );
        return libraryOk(viewLibraryCopy(row), row.id);
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw duplicateCopyIdentifier();
      throw error;
    }
  });
}

const duplicateCopyIdentifier = () =>
  libraryConflict(
    'LIBRARY.COPY.DUPLICATE_IDENTIFIER',
    'A copy with this identifier already exists in this school.',
  );

const RETIRE_REFUSALS = {
  ALREADY_RETIRED: 'This copy is already retired.',
  OPEN_LOAN:
    'This copy is on loan. Record the return or the loss first, then retire it.',
  RESERVED:
    'This copy is reserved. Cancel the reservation first, then retire it.',
} as const;

export function retireLibraryCopy(
  prisma: PrismaService,
  actor: LibraryActor,
  copyId: string,
  dto: RetireLibraryCopyDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.copy.write',
    );
    const found = await prisma.library_copies.findFirst({
      where: {
        id: copyId,
        tenant_id: actor.tenantId,
        ...libraryRecordScopeWhere<Prisma.library_copiesWhereInput>(scope),
      },
      select: { organization_id: true },
    });
    if (!found) {
      throw libraryNotFound('library.copy.retire', actor, 'Copy not found');
    }
    const organizationId = found.organization_id;
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    return runLibraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.copy.retire',
        input: {
          copyId,
          expected_version: dto.expected_version,
          reason: dto.reason,
        },
      },
      async (tx) => {
        const copy = await tx.library_copies.findFirst({
          where: {
            id: copyId,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
          },
        });
        if (!copy) {
          throw libraryNotFound(
            'library.copy.retire',
            actor,
            'Copy not found',
            'SCOPE_MISS',
            organizationId,
          );
        }
        // The open-loan check and the retirement are one transaction (FR-012).
        const openLoan = await tx.library_loans.findFirst({
          where: {
            copy_id: copyId,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            returned_at: null,
          },
          select: { id: true },
        });
        const plan = planCopyRetirement({
          custodyState: copy.custody_state as LibraryCustodyState,
          hasOpenLoan: openLoan !== null,
        });
        if (!plan.ok) {
          return libraryLost(
            `LIBRARY.COPY.${plan.reason}`,
            RETIRE_REFUSALS[plan.reason],
          );
        }
        const decision = decideCustodyTransition(
          {
            state: copy.custody_state as LibraryCustodyState,
            version: copy.version,
          },
          { event: 'RETIRE', expectedVersion: dto.expected_version },
        );
        const applied =
          decision.outcome === 'APPLY' &&
          (await casCopyTransition(tx, ctx, {
            copy,
            event: 'RETIRE',
            from: [plan.from],
            to: 'RETIRED',
            data: { retired_at: new Date() },
          }));
        if (!applied) {
          await recordCustodyConflict(tx, ctx, {
            targetKind: 'COPY',
            targetId: copyId,
            event: 'RETIRE',
            seenState: copy.custody_state,
            wantedState: 'RETIRED',
            expectedVersion: dto.expected_version,
            reason: 'VERSION_STALE',
          });
          return libraryLost(
            'LIBRARY.CUSTODY.VERSION_STALE',
            'This copy changed since you opened it. Reload it and try again.',
          );
        }
        await appendLibraryAudit(
          tx,
          ctx,
          'library.copy.retired',
          'library_copy',
          copyId,
        );
        return libraryOk(
          await readCopy(tx, actor.tenantId, organizationId, copyId),
          copyId,
        );
      },
      (client, id) => readCopy(client, actor.tenantId, organizationId, id),
    );
  });
}
