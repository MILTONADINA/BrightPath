import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { planLicenceTerms } from '../common/graph-library-policy-helper';
import {
  libraryRecordScopeWhere,
  resolveLibraryCapabilityScope,
  resolveLibraryWriteOrganization,
} from './library-organization-scope.helper';
import type {
  RegisterLibraryLicenceDto,
  ChangeLibraryLicenceDto,
} from './dto/library.dto';
import {
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
  LibraryActor,
  LibraryClient,
  appendLibraryAudit,
  assertLibraryActor,
  libraryIntent,
  libraryLost,
  libraryNotFound,
  libraryOk,
  libraryUnprocessable,
} from './library-core.helper';
import { viewLibraryLicence } from './library-views.helper';

// ---------------------------------------------------------------------------
// Licences (BP-LIBRARY-LICENCE-REGISTER-001).
// ---------------------------------------------------------------------------

const LICENCE_REFUSALS = {
  ENTITLEMENT_REQUIRED: 'A licence needs its entitlement reference.',
  LIMIT_NOT_POSITIVE: 'A licence needs a concurrency limit of at least one.',
  EXPIRY_NOT_FUTURE: 'A licence must expire in the future.',
} as const;

function licenceNotFound(): NotFoundException {
  return new NotFoundException('Licence not found');
}

function readLicence(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const row = await client.library_licences.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!row) throw licenceNotFound();
    return viewLibraryLicence(row);
  });
}

export function registerLibraryLicence(
  prisma: PrismaService,
  actor: LibraryActor,
  dto: RegisterLibraryLicenceDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const organizationId = await resolveLibraryWriteOrganization(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.licence.write',
      dto.organization_id,
    );
    const expiresAt = new Date(dto.expires_at);
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    const intent = libraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.licence.register',
        input: {
          title_id: dto.title_id,
          entitlement_ref: dto.entitlement_ref,
          concurrency_limit: dto.concurrency_limit,
          expires_at: dto.expires_at,
        },
      },
      (client, id) => readLicence(client, actor.tenantId, organizationId, id),
    );
    const first = await intent.replay();
    if (first !== null) return first;
    const title = await prisma.library_titles.findFirst({
      where: {
        id: dto.title_id,
        tenant_id: actor.tenantId,
        organization_id: organizationId,
      },
      select: { id: true },
    });
    if (!title) {
      throw libraryNotFound(
        'library.licence.register',
        actor,
        'Title not found',
      );
    }
    const terms = planLicenceTerms({
      entitlementRef: dto.entitlement_ref,
      concurrencyLimit: dto.concurrency_limit,
      expiresAt,
      now: new Date(),
    });
    if (!terms.ok) {
      throw libraryUnprocessable(
        `LIBRARY.LICENCE.${terms.reason}`,
        LICENCE_REFUSALS[terms.reason],
      );
    }
    return intent.run(async (tx) => {
      const row = await tx.library_licences.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          title_id: dto.title_id,
          entitlement_ref: dto.entitlement_ref.trim(),
          concurrency_limit: dto.concurrency_limit,
          expires_at: expiresAt,
          created_by: actor.userId,
        },
      });
      await appendLibraryAudit(
        tx,
        ctx,
        'library.licence.registered',
        'library_licence',
        row.id,
      );
      return libraryOk(viewLibraryLicence(row), row.id);
    });
  });
}

export function changeLibraryLicence(
  prisma: PrismaService,
  actor: LibraryActor,
  licenceId: string,
  dto: ChangeLibraryLicenceDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.licence.write',
    );
    const found = await prisma.library_licences.findFirst({
      where: {
        id: licenceId,
        tenant_id: actor.tenantId,
        ...libraryRecordScopeWhere<Prisma.library_licencesWhereInput>(scope),
      },
    });
    if (!found) {
      throw libraryNotFound(
        'library.licence.change',
        actor,
        'Licence not found',
      );
    }
    const organizationId = found.organization_id;
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    const intent = libraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.licence.change',
        input: {
          licenceId,
          expected_version: dto.expected_version,
          entitlement_ref: dto.entitlement_ref,
          concurrency_limit: dto.concurrency_limit,
          expires_at: dto.expires_at,
        },
      },
      (client, id) => readLicence(client, actor.tenantId, organizationId, id),
    );
    const first = await intent.replay();
    if (first !== null) return first;
    const next = {
      entitlement_ref: dto.entitlement_ref?.trim() ?? found.entitlement_ref,
      concurrency_limit: dto.concurrency_limit ?? found.concurrency_limit,
      expires_at: dto.expires_at ? new Date(dto.expires_at) : found.expires_at,
    };
    const terms = planLicenceTerms({
      entitlementRef: next.entitlement_ref,
      concurrencyLimit: next.concurrency_limit,
      expiresAt: next.expires_at,
      now: new Date(),
    });
    if (!terms.ok) {
      throw libraryUnprocessable(
        `LIBRARY.LICENCE.${terms.reason}`,
        LICENCE_REFUSALS[terms.reason],
      );
    }
    return intent.run(async (tx) => {
      const moved = await tx.library_licences.updateMany({
        where: {
          id: licenceId,
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          version: dto.expected_version,
        },
        data: { ...next, version: { increment: 1 }, updated_at: new Date() },
      });
      if (moved.count === 0) {
        return libraryLost(
          'LIBRARY.CUSTODY.VERSION_STALE',
          'This licence changed since you opened it. Reload it and try again.',
        );
      }
      await appendLibraryAudit(
        tx,
        ctx,
        'library.licence.changed',
        'library_licence',
        licenceId,
      );
      return libraryOk(
        await readLicence(tx, actor.tenantId, organizationId, licenceId),
        licenceId,
      );
    });
  });
}
