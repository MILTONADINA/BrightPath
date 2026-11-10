import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveActorCapabilityOrganizationScope,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import type {
  ExportPurpose,
  ExportState,
} from './graph-api-cohort-export-policy-helper';
import { EXPORT_STATES } from './graph-api-cohort-export-policy-helper';

/** Provisional planning limits (LB-33); profile configuration replaces them. */
export const EXPORT_DEFAULT_ROW_LIMIT = 5000;
export const EXPORT_DEFAULT_BYTE_LIMIT = BigInt(25 * 1024 * 1024);

/** Roles whose role rows authorize an export request (provisional, ADR-006). */
export const EXPORT_REQUEST_ROLES = ['admin', 'principal'] as const;

/** Safe view: never a storage path, never a recipient's contact details. */
export interface ExportJobView {
  id: string;
  state: ExportState;
  purpose: ExportPurpose;
  catalogue_operation_id: string;
  completeness: string | null;
  expires_at: string | null;
  created_at: string;
  state_changed_at: string;
}

export interface ExportJobRow {
  id: string;
  purpose: string;
  catalogue_operation_id: string;
  state: string;
  completeness: string | null;
  expires_at: Date | null;
  created_at: Date;
  state_changed_at: Date;
  filters: Prisma.JsonValue;
  requester_id: string;
  organization_id: string;
}

export function toExportJobView(job: ExportJobRow): ExportJobView {
  // Fail closed: a stored state outside the registered lifecycle is never shown
  // or acted on (FR-004); the detail stays server-side.
  if (!(EXPORT_STATES as readonly string[]).includes(job.state)) {
    throw new Error('export job carries an unregistered lifecycle state');
  }
  return {
    id: job.id,
    state: job.state as ExportState,
    purpose: job.purpose as ExportPurpose,
    catalogue_operation_id: job.catalogue_operation_id,
    completeness: job.completeness,
    expires_at: job.expires_at ? job.expires_at.toISOString() : null,
    created_at: job.created_at.toISOString(),
    state_changed_at: job.state_changed_at.toISOString(),
  };
}

/** Organization predicate for a list or single-row read; empty scope matches nothing. */
export function exportOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.export_jobsWhereInput {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: [...scope.organizationIds] } };
}

/** Resolves the caller's tenant; a caller without one is refused before any read. */
export async function exportTenantOf(
  prisma: PrismaService,
  userId: string,
): Promise<string> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) {
    throw new ForbiddenException(
      'User not found or not associated with a tenant',
    );
  }
  return profile.tenant_id;
}

/** The caller's school scope for export operations, re-resolved on every call. */
export function exportRequestScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<ActorOrganizationScope> {
  return resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    EXPORT_REQUEST_ROLES,
  );
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

export function asJsonRecord(value: Prisma.JsonValue): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
