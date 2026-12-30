/**
 * BP-ERROR-CONTRACT-001 (feature 25 FR-002/FR-004, "Alerts": an unregistered
 * code reaching a client must be zero): a RolesGuard role refusal answers the
 * registered OPERATION.NOT_PERMITTED, the same code every capability guard
 * answers, with the unchanged 403 and the unchanged message.
 *
 * The decision table is the guard's who-is-allowed contract; it must hold
 * identically before and after the code change. The code assertions are the
 * part that fails when the guard changes its public OPERATION.NOT_PERMITTED code.
 * Legacy FORBIDDEN refusals now bind to the same registered entry.
 */
import {
  liveOperatorGrantReads,
  tenantlessProfileReads,
} from './live-operator.spec-helper';
import { ForbiddenException, HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES, type AppRole } from './app-roles';
import { ROLES_KEY } from './roles.decorator';
import { RolesGuard } from './roles.guard';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import { registryEntryFor } from '../common/errors/error-contract.registry';
import { filterException } from '../common/filters/error-envelope.fixture';

interface Row {
  readonly name: string;
  /** Live profile tenant; null = a tenant-less (global) principal. */
  readonly tenant: string | null;
  readonly assigned: readonly string[];
  readonly required: readonly AppRole[];
  readonly allowed: boolean;
  /** Exact message the refusal carries (unchanged policy). */
  readonly message?: string;
  /** The tenant-less principal also holds a live operator grant. */
  readonly liveOperator?: boolean;
}

const insufficient = (required: readonly AppRole[]): string =>
  `Insufficient permissions. Required: ${required.join(' or ')}`;
const NO_ROLES = 'No roles assigned to this user';

const A = APP_ROLES;
const TABLE: readonly Row[] = [
  {
    name: 'admin on an admin route',
    tenant: 'tenant-1',
    assigned: ['admin'],
    required: [A.ADMIN],
    allowed: true,
  },
  {
    name: 'legacy school_admin normalizes to admin',
    tenant: 'tenant-1',
    assigned: ['school_admin'],
    required: [A.ADMIN],
    allowed: true,
  },
  {
    name: 'case-insensitive ADMIN',
    tenant: 'tenant-1',
    assigned: ['ADMIN'],
    required: [A.ADMIN],
    allowed: true,
  },
  {
    name: 'one of two required roles',
    tenant: 'tenant-1',
    assigned: ['teacher'],
    required: [A.ADMIN, A.TEACHER],
    allowed: true,
  },
  {
    name: 'class_teacher implies teacher',
    tenant: 'tenant-1',
    assigned: ['class_teacher'],
    required: [A.TEACHER],
    allowed: true,
  },
  {
    name: 'mixed rows, one authorizes',
    tenant: 'tenant-1',
    assigned: ['student', 'admin'],
    required: [A.ADMIN],
    allowed: true,
  },
  {
    name: 'parent on a parent route',
    tenant: 'tenant-1',
    assigned: ['parent'],
    required: [A.PARENT],
    allowed: true,
  },
  {
    name: 'global platform_admin, tenant-less',
    liveOperator: true,
    tenant: null,
    assigned: ['platform_admin'],
    required: [A.PLATFORM_ADMIN],
    allowed: true,
  },
  {
    name: 'teacher on an admin route',
    tenant: 'tenant-1',
    assigned: ['teacher'],
    required: [A.ADMIN],
    allowed: false,
    message: insufficient([A.ADMIN]),
  },
  {
    name: 'student on an admin-or-teacher route',
    tenant: 'tenant-1',
    assigned: ['student'],
    required: [A.ADMIN, A.TEACHER],
    allowed: false,
    message: insufficient([A.ADMIN, A.TEACHER]),
  },
  {
    name: 'implication is not reversed',
    tenant: 'tenant-1',
    assigned: ['teacher'],
    required: [A.CLASS_TEACHER],
    allowed: false,
    message: insufficient([A.CLASS_TEACHER]),
  },
  {
    name: 'unknown role label',
    tenant: 'tenant-1',
    assigned: ['janitor'],
    required: [A.ADMIN],
    allowed: false,
    message: insufficient([A.ADMIN]),
  },
  {
    name: 'tenant platform_admin row is not admin',
    tenant: 'tenant-1',
    assigned: ['platform_admin'],
    required: [A.ADMIN],
    allowed: false,
    // INV-AUTHZ-350: the label is dropped, so no role remains.
    message: NO_ROLES,
  },
  {
    name: 'tenant-less teacher on a platform route',
    tenant: null,
    assigned: ['teacher'],
    required: [A.PLATFORM_ADMIN],
    allowed: false,
    message: insufficient([A.PLATFORM_ADMIN]),
  },
  {
    name: 'no roles assigned',
    tenant: 'tenant-1',
    assigned: [],
    required: [A.ADMIN],
    allowed: false,
    message: NO_ROLES,
  },
];

async function guardFor(row: Row): Promise<RolesGuard> {
  const reads = requestSnapshotReads({
    tenantId: row.tenant,
    roles: row.assigned.map((role) => ({
      role,
      tenant_id: row.tenant,
      organization_id: null,
    })),
  });
  // INV-AUTHZ-350: the row counts only for a live operator.
  if (row.liveOperator) {
    Object.assign(reads, liveOperatorGrantReads('user-1'));
    Object.assign(reads.profiles, {
      findMany: tenantlessProfileReads().findMany,
    });
  }
  const module = await Test.createTestingModule({
    providers: [
      RolesGuard,
      Reflector,
      { provide: PrismaService, useValue: reads },
    ],
  }).compile();
  return module.get(RolesGuard);
}

function contextFor(row: Row): ExecutionContextHost {
  class RoleGatedController {}
  const handler = (): void => undefined;
  Reflect.defineMetadata(ROLES_KEY, [...row.required], handler);
  const request = {
    user: { sub: 'user-1' },
    headers: {},
    query: {},
    body: {},
    params: {},
  };
  return new ExecutionContextHost([request, {}], RoleGatedController, handler);
}

async function decide(row: Row): Promise<'allowed' | HttpException> {
  const guard = await guardFor(row);
  try {
    await guard.canActivate(contextFor(row));
    return 'allowed';
  } catch (error) {
    if (error instanceof HttpException) return error;
    throw error;
  }
}

describe('RolesGuard decision table (unchanged by the registered-code fix)', () => {
  it.each(TABLE.map((row) => [row.name, row] as const))(
    '%s',
    async (_name, row) => {
      const outcome = await decide(row);
      if (row.allowed) {
        expect(outcome).toBe('allowed');
        return;
      }
      expect(outcome).toBeInstanceOf(ForbiddenException);
      if (outcome === 'allowed') return;
      expect(outcome.getStatus()).toBe(403);
      expect(outcome.message).toBe(row.message);
    },
  );
});

describe('BP-ERROR-CONTRACT-001: a RolesGuard role refusal carries a registered code', () => {
  const refused = TABLE.filter((row) => !row.allowed);

  it('the code it answers is registered as a 403 capability refusal', () => {
    const entry = registryEntryFor(ErrorCode.OPERATION_NOT_PERMITTED);
    expect(entry).not.toBeNull();
    expect(entry?.status).toBe(403);
    expect(registryEntryFor('FORBIDDEN')).toBe(entry);
  });

  it.each(refused.map((row) => [row.name, row] as const))(
    '%s answers 403 OPERATION.NOT_PERMITTED with the unchanged message',
    async (_name, row) => {
      const outcome = await decide(row);
      expect(outcome).not.toBe('allowed');
      if (outcome === 'allowed') return;

      const filtered = filterException(outcome, '/api/v1/students');
      expect(filtered.status).toBe(403);
      expect(filtered.body.error.code).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
      expect(filtered.body.error.message).toBe(row.message);
      // Registered binding stamped by the filter, not the unregistered fallback.
      expect(filtered.body.error.message_key).toBe(
        registryEntryFor(ErrorCode.OPERATION_NOT_PERMITTED)?.message_key,
      );
      expect(filtered.body.error.message_key).not.toBe('error.unregistered');
      // No details: the refusal reveals nothing about any resource.
      expect(filtered.body.error.details).toBeUndefined();
    },
  );
});
