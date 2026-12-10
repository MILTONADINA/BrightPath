import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { GDPR_CONSENT_TYPES } from './dto/create-consent.dto';
import { assertErasureSubjectInTenant } from './gdpr-erasure-subject.guard';
import {
  assertGdprSubjectOrganizationAuthority,
  type GdprActorContext,
} from './gdpr-subject-organization.guard';

export function consentNotFound(): NotFoundException {
  return new NotFoundException('Consent subject not found');
}

/** INV-TENANCY-002/013/035, ADR-006: no consent data before subject authority. */
export async function assertConsentSubjectAuthority(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  actor: GdprActorContext | undefined,
): Promise<void> {
  if (!tenantId || !actor?.actorUserId || !actor.organizationScope)
    throw new ForbiddenException('GDPR subject organization scope is required');
  try {
    // The organization guard's self shortcut is not a tenant membership proof.
    await assertErasureSubjectInTenant(prisma, userId, tenantId);
    await assertGdprSubjectOrganizationAuthority(
      prisma,
      userId,
      tenantId,
      actor,
    );
  } catch (error) {
    if (
      error instanceof ForbiddenException ||
      error instanceof NotFoundException
    )
      throw consentNotFound();
    throw error;
  }
}

/** A shared-table id is not authority to address a different record kind. */
export function consentSubject(category: string): string {
  const match =
    /^user_consent_([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})_(.+)$/i.exec(
      category,
    );
  if (!match || !GDPR_CONSENT_TYPES.includes(match[2])) throw consentNotFound();
  return match[1];
}

export function consentSettings(settings: Prisma.JsonValue): Prisma.JsonObject {
  return settings !== null &&
    typeof settings === 'object' &&
    !Array.isArray(settings)
    ? settings
    : {};
}

/** Never return a tenant_settings row or unrecognized JSON fields. */
export function consentResponse(record: {
  id: string;
  settings: Prisma.JsonValue;
}) {
  const data = consentSettings(record.settings);
  return {
    id: record.id,
    consent_type:
      typeof data.consent_type === 'string' ? data.consent_type : '',
    granted: Boolean(data.granted ?? false),
    granted_at: data.granted_at ?? null,
    legal_basis:
      typeof data.legal_basis === 'string' ? data.legal_basis : 'consent',
    version: Number(data.version ?? 1),
  };
}

/**
 * The unique (tenant, category) index is the arbiter when two first writes for
 * one subject and purpose race. The loser is told to retry, exactly like a lost
 * compare-and-set on an existing row, instead of surfacing a storage error.
 */
export function isConsentCategoryTaken(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}
