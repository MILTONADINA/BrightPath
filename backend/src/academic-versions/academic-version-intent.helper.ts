import { createHash } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  HttpException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../auth/roles.decorator';

/** Roles that may write academic structure versions (calendar, cohort, assignment). */
export const ACADEMIC_VERSION_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.HOD,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;

export type AcademicVersionOperation =
  | 'CALENDAR_DRAFT_CREATE'
  | 'CALENDAR_PUBLISH'
  | 'COHORT_CREATE'
  | 'COHORT_SUPERSEDE'
  | 'ASSIGNMENT_CREATE'
  | 'ASSIGNMENT_SUPERSEDE';

type Db = Prisma.TransactionClient;

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      out[key] = canonical((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value ?? null;
}

/**
 * Digest of the exact request an intent carries. A replay must match it; the
 * same intent with any other operation, school or payload is a conflict.
 */
export function versionIntentDigest(
  operation: AcademicVersionOperation,
  organizationId: string,
  payload: Record<string, unknown>,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify(
        canonical({ operation, organization_id: organizationId, payload }),
      ),
    )
    .digest('hex');
}

/** Resolve the caller's tenant from the profile; fail closed without one. */
export async function resolveAcademicVersionTenant(
  prisma: PrismaService,
  userId: string,
): Promise<string> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) {
    throw new ForbiddenException('User does not have a tenant assigned');
  }
  return profile.tenant_id;
}

/**
 * Replay lookup for one intent inside one school. Returns the result version id
 * of the earlier identical request, or null when the intent is new.
 */
export async function findVersionIntentResult(
  db: Db,
  tenantId: string,
  organizationId: string,
  intentId: string,
  operation: AcademicVersionOperation,
  digest: string,
): Promise<string | null> {
  const prior = await db.academic_version_intents.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      intent_id: intentId,
    },
    select: { operation: true, request_digest: true, result_id: true },
  });
  if (!prior) return null;
  if (prior.operation !== operation || prior.request_digest !== digest) {
    throw new ConflictException('academic.intent_conflict');
  }
  return prior.result_id;
}

/** Record the result of a new intent in the same transaction as its effect. */
export async function recordVersionIntent(
  db: Db,
  args: {
    tenantId: string;
    organizationId: string;
    intentId: string;
    operation: AcademicVersionOperation;
    digest: string;
    resultId: string;
    actorId: string;
  },
): Promise<void> {
  await db.academic_version_intents.create({
    data: {
      tenant_id: args.tenantId,
      organization_id: args.organizationId,
      intent_id: args.intentId,
      operation: args.operation,
      request_digest: args.digest,
      result_id: args.resultId,
      created_by: args.actorId,
    },
  });
}

/**
 * Translate a database refusal from the academic version guards into an HTTP
 * conflict carrying the stable `academic.*` code. Anything else is not ours and
 * is rethrown unchanged.
 */
export function mapAcademicVersionError(error: unknown): never {
  if (error instanceof HttpException) throw error;
  const message = error instanceof Error ? error.message : String(error);
  const match = /academic\.[a-z_]+/.exec(message);
  if (match) throw new ConflictException(match[0]);
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    throw new ConflictException('academic.version_conflict');
  }
  throw error instanceof Error
    ? error
    : new InternalServerErrorException('academic version write failed');
}

/** Postgres `date` values as YYYY-MM-DD strings (no timezone shift). */
export function toDateOnly(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

/** Strict calendar-date parse for YYYY-MM-DD input; null when not a real date. */
export function parseLocalDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || toDateOnly(date) !== value
    ? null
    : date;
}
