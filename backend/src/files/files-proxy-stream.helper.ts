/**
 * Feature 26 FR-010 / US-26.6 (BP-FILE-REVOCATION-BOUNDARY-001): the NestJS
 * streaming proxy read.
 *
 * Before the first byte, before a range request, and at every
 * profile-bounded chunk boundary the stream asks FileProxyRevalidationGate,
 * which re-reads CURRENT authority (principal, relationship, tenant + school
 * scope, purpose, object and profile generation) from the database. On any
 * mismatch, revocation or unavailable authority it stops BEFORE the next
 * chunk. Bytes already delivered are never claimed recalled.
 *
 * Deny by default:
 * - no release-profile boundary declaration -> the read is disabled (503);
 * - only USABLE/ATTACHED custody streams; QUARANTINED, REJECTED, unknown
 *   (legacy NULL) and every other state answer FILE.NOT_FOUND;
 * - a non-staff caller reads only their own upload or a file bound to a
 *   student they currently hold a relationship with.
 */
import { Logger } from '@nestjs/common';
import { normalizeRole } from '../auth/app-roles';
import { LEARNER_ROLES } from '../auth/role-sets';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  organizationRecordScopeWhere,
  resolveActorRoleRows,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import {
  FileExposureBoundaryDeclaration,
  validateBoundaryDeclaration,
} from '../common/custody/file-exposure-boundary.policy';
import {
  FileAuthorityBinding,
  FileProxyRevalidationGate,
  ProxyGateDecision,
} from '../common/custody/file-proxy-revalidation.policy';
import {
  FileCustodyState,
  isServable,
} from '../common/custody/file-custody-state';
import { PrismaService } from '../prisma/prisma.service';
import { attachmentDisposition } from '../common/security-content/context-encoders.helper';

export const FILE_PROXY_PROFILE_SOURCE = Symbol('FILE_PROXY_PROFILE_SOURCE');
export const FILE_PROXY_PURPOSE = 'FILE_CONTENT_READ';
/** Upper bound on one chunk regardless of the declared boundary. */
export const FILE_PROXY_MAX_CHUNK_BYTES = 256 * 1024;
export const TENANT_WIDE_SCHOOL = 'TENANT_WIDE';

export interface FileProxyProfile {
  declaration: FileExposureBoundaryDeclaration;
  /** Release-profile generation; a change stops open streams. */
  generation: number;
}

/** Source of the active release profile's proxy declaration. */
export interface FileProxyProfileSource {
  current(): Promise<FileProxyProfile | null>;
}

/**
 * Default: no approved profile declares a per-boundary exposure (feature 26
 * open question 3 / LB-33), so the proxy read stays disabled.
 */
export const disabledFileProxyProfileSource: FileProxyProfileSource = {
  current: () => Promise.resolve(null),
};

export interface FileProxyCaller {
  tenantId: string;
  userId: string;
}

const PROXY_RECORD_SELECT = {
  id: true,
  path: true,
  file_name: true,
  mime_type: true,
  size_bytes: true,
  organization_id: true,
  custody_state: true,
  uploaded_by: true,
  entity_type: true,
  entity_id: true,
  created_at: true,
} as const;

export interface ProxyFileRecord {
  id: string;
  path: string;
  file_name: string;
  mime_type: string;
  size_bytes: bigint | number;
  organization_id: string | null;
  custody_state: string | null;
  uploaded_by: string | null;
  entity_type: string | null;
  entity_id: string | null;
  created_at: Date;
}

export interface CurrentFileReadAuthority {
  binding: FileAuthorityBinding;
  record: ProxyFileRecord;
}

function servableState(state: string | null): boolean {
  if (!state) return false;
  const known = (Object.values(FileCustodyState) as string[]).includes(state);
  return known && isServable(state as FileCustodyState);
}

async function currentRelationship(
  prisma: PrismaService,
  caller: FileProxyCaller,
  roles: string[],
  record: ProxyFileRecord,
): Promise<string | null> {
  const nonStaff = roles.length > 0 && roles.every((r) => LEARNER_ROLES.has(r));
  if (!nonStaff)
    return roles.length
      ? `staff:${record.organization_id ?? TENANT_WIDE_SCHOOL}`
      : null;
  if (record.uploaded_by && record.uploaded_by === caller.userId)
    return 'uploader';
  if (record.entity_type !== 'student' || !record.entity_id) return null;
  try {
    await validateParentChildAccess(
      prisma,
      caller.userId,
      record.entity_id,
      roles,
      caller.tenantId,
    );
    return `student:${record.entity_id}`;
  } catch {
    return null;
  }
}

/**
 * Re-read CURRENT authority for one file read. Every query carries the
 * tenant predicate and the caller's current school scope. Null = revoked,
 * out of scope, not servable or no active profile.
 */
export async function resolveCurrentFileReadAuthority(
  prisma: PrismaService,
  caller: FileProxyCaller,
  fileId: string,
  profiles: FileProxyProfileSource,
): Promise<CurrentFileReadAuthority | null> {
  const profile = await profiles.current();
  if (!profile || !validateBoundaryDeclaration(profile.declaration).ok)
    return null;
  const roleRows = await resolveActorRoleRows(
    prisma,
    caller.tenantId,
    caller.userId,
  );
  const roles = [
    ...new Set(
      roleRows
        .map((r) => normalizeRole(r.role))
        .filter((r): r is NonNullable<typeof r> => r !== null),
    ),
  ] as string[];
  if (roles.length === 0) return null;
  const scope = scopeFromRoleRows(roleRows);
  const record = (await prisma.file_records.findFirst({
    where: {
      id: fileId,
      tenant_id: caller.tenantId,
      deleted_at: null,
      ...organizationRecordScopeWhere(scope),
    },
    select: PROXY_RECORD_SELECT,
  })) as ProxyFileRecord | null;
  if (!record || !servableState(record.custody_state)) return null;
  const relationshipId = await currentRelationship(
    prisma,
    caller,
    roles,
    record,
  );
  if (!relationshipId) return null;
  return {
    record,
    binding: {
      principalId: caller.userId,
      relationshipId,
      tenantId: caller.tenantId,
      schoolId: record.organization_id ?? TENANT_WIDE_SCHOOL,
      purpose: FILE_PROXY_PURPOSE,
      objectKey: record.path,
      objectVersion: `${record.created_at.toISOString()}:${String(record.size_bytes)}`,
      profileGeneration: profile.generation,
    },
  };
}

export interface ByteRange {
  start: number;
  end: number;
}

function rangeRefused(): never {
  throw new DomainException(
    ErrorCode.STORAGE_PROXY_RANGE_NOT_SATISFIABLE,
    'Only one satisfiable byte range is supported',
  );
}

/** Parse one `bytes=` range. Undefined header = whole object. */
export function parseSingleByteRange(
  header: string | undefined,
  size: number,
): ByteRange | null {
  if (header === undefined || header === '') return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === '' && m[2] === '') || size <= 0) rangeRefused();
  if (m[1] === '') {
    const suffix = Number(m[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) rangeRefused();
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }
  const start = Number(m[1]);
  const end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start > end ||
    start >= size
  ) {
    rangeRefused();
  }
  return { start, end };
}

/** Minimal response surface so the stream is testable without Express. */
export interface ProxySink {
  status(code: number): void;
  setHeader(name: string, value: string): void;
  write(chunk: Buffer): Promise<void>;
  end(): void;
  /** Abort the connection: the client sees a truncated body, never a success. */
  abort(): void;
}

export interface ProxyDependencies {
  prisma: PrismaService;
  profiles: FileProxyProfileSource;
  /** Fetch the object bytes from the provider by server-held key. */
  fetchObject(objectKey: string): Promise<Buffer>;
  logger?: Pick<Logger, 'warn'>;
  now?: () => number;
}

export interface ProxyOutcome {
  completed: boolean;
  deliveredBytes: number;
  stop?: Extract<ProxyGateDecision, { proceed: false }>;
}

function boundaryDenied(): never {
  throw new DomainException(
    ErrorCode.STORAGE_PROXY_BOUNDARY_DENIED,
    'Current authority no longer covers this file read',
  );
}

/** At most 200 code points of the stored name reach the header encoder. */
function boundedFileName(name: string): string {
  return Array.from(name).slice(0, 200).join('') || 'file';
}

export function proxyResponseHeaders(
  record: Pick<ProxyFileRecord, 'file_name' | 'mime_type'>,
  range: ByteRange | null,
  total: number,
): Record<string, string> {
  const length = range ? range.end - range.start + 1 : total;
  return {
    'Content-Type': record.mime_type || 'application/octet-stream',
    'Content-Length': String(length),
    'Content-Disposition': attachmentDisposition(
      boundedFileName(record.file_name),
    ),
    'Cache-Control': 'private, no-store',
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
    ...(range
      ? { 'Content-Range': `bytes ${range.start}-${range.end}/${total}` }
      : {}),
  };
}

/** Serve one proxy read through the revalidation gate. */
export async function serveFileThroughProxy(
  deps: ProxyDependencies,
  caller: FileProxyCaller,
  fileId: string,
  rangeHeader: string | undefined,
  sink: ProxySink,
): Promise<ProxyOutcome> {
  const profile = await deps.profiles.current();
  const verdict = validateBoundaryDeclaration(profile?.declaration);
  if (!profile || !verdict.ok) {
    throw new DomainException(
      ErrorCode.STORAGE_PROXY_PROFILE_UNAVAILABLE,
      'File proxy reads are not enabled by the active release profile',
    );
  }
  const initial = await resolveCurrentFileReadAuthority(
    deps.prisma,
    caller,
    fileId,
    deps.profiles,
  );
  if (!initial) {
    throw new DomainException(ErrorCode.FILE_NOT_FOUND, 'File not found');
  }
  const gate = new FileProxyRevalidationGate(
    initial.binding,
    profile.declaration,
    async () =>
      (
        await resolveCurrentFileReadAuthority(
          deps.prisma,
          caller,
          fileId,
          deps.profiles,
        )
      )?.binding ?? null,
    deps.now,
  );
  if (!(await gate.beforeFirstByte()).proceed) boundaryDenied();

  let bytes: Buffer;
  try {
    bytes = await deps.fetchObject(initial.record.path);
  } catch {
    throw new DomainException(ErrorCode.FILE_NOT_FOUND, 'File not found');
  }
  const range = parseSingleByteRange(rangeHeader, bytes.length);
  if (range && !(await gate.beforeRequest('RANGE')).proceed) boundaryDenied();

  sink.status(range ? 206 : 200);
  for (const [k, v] of Object.entries(
    proxyResponseHeaders(initial.record, range, bytes.length),
  )) {
    sink.setHeader(k, v);
  }
  const start = range?.start ?? 0;
  const end = range?.end ?? bytes.length - 1;
  const chunkSize = Math.min(
    verdict.declaration.maxBytes,
    FILE_PROXY_MAX_CHUNK_BYTES,
  );
  for (let offset = start; offset <= end; offset += chunkSize) {
    const len = Math.min(chunkSize, end + 1 - offset);
    const decision = await gate.beforeChunk(len);
    if (!decision.proceed) {
      // FR-011: the cutoff record states the irreversible boundary; bytes
      // already delivered are counted, never claimed recalled.
      deps.logger?.warn(
        `proxy_boundary_cutoff boundary=${decision.boundary} reason=${decision.reason} ` +
          `delivered_bytes=${decision.deliveredBytes} recallable=false`,
      );
      sink.abort();
      return {
        completed: false,
        deliveredBytes: gate.totalDeliveredBytes,
        stop: decision,
      };
    }
    await sink.write(bytes.subarray(offset, offset + len));
    gate.recordDelivered(len);
  }
  sink.end();
  return { completed: true, deliveredBytes: gate.totalDeliveredBytes };
}
