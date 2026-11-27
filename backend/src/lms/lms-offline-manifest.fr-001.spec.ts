/**
 * Feature 69 behaviour proof for FR-001 / US-69.1 (and the FR-012 rate-limit
 * declaration) on GET /offline/preload, the preload manifest route.
 *
 * - Release 1 admits the route nowhere: 404 RELEASE.OPERATION.DISABLED.
 * - Deny by default: no capability grant means 404, no lease read at all.
 * - Every Prisma query carries tenant AND school AND principal predicates;
 *   the keyset cursor is an extra predicate; pages are capped at 100.
 * - Entries carry no content bytes, integrity hash or custody reference;
 *   revoked leases are `locked`, expired ones `expired`, both status-only.
 * - FR-012: the route draws on the `preload` bucket.
 */
import { HttpException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE } from '../common/graph-lms-offline-experience-policy-helper';
import { LmsOfflineManifestController } from './lms-offline-manifest.controller';
import {
  LmsOfflineManifestService,
  manifestStatus,
} from './lms-offline-manifest.service';
import {
  LMS_OFFLINE_OPERATION_KEY,
  LmsOfflineProfileGuard,
} from './lms-offline-profile.guard';
import { LMS_OFFLINE_RATE_BUCKET_KEY } from './lms-offline-rate-limit.guard';
import { LmsOfflineManifestQueryDto } from './dto/lms-offline-manifest.dto';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const AUTH_ID = '66666666-6666-4666-8666-666666666666';
const LEASE_ID = '77777777-7777-4777-8777-777777777777';
const CURSOR = '88888888-8888-4888-8888-888888888888';
const RESOURCE = '99999999-9999-4999-8999-999999999999';
const HOUR = 60 * 60 * 1000;
const actor = { tenantId: TENANT, actorId: ACTOR };
const user = { sub: ACTOR, tenant_id: TENANT };

function codeOf(err: unknown): string | undefined {
  if (!(err instanceof HttpException)) return undefined;
  return (err.getResponse() as { code?: string }).code;
}

describe('FR-001 / US-69.1: GET /offline/preload is profile-gated', () => {
  it('release 1 answers 404 RELEASE.OPERATION.DISABLED before any read', () => {
    const guard = new LmsOfflineProfileGuard(
      new Reflector(),
      { log: jest.fn() } as unknown as AuditService,
      FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
    );
    const ctx = {
      getHandler: () => LmsOfflineManifestController.prototype.list,
      getClass: () => LmsOfflineManifestController,
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as unknown as ExecutionContext;
    let thrown: unknown;
    try {
      guard.canActivate(ctx);
    } catch (err) {
      thrown = err;
    }
    expect(codeOf(thrown)).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect((thrown as HttpException).getStatus()).toBe(404);
  });

  it('declares an operation id and the FR-012 preload bucket', () => {
    const reflector = new Reflector();
    const handler = LmsOfflineManifestController.prototype.list;
    expect(reflector.get(LMS_OFFLINE_OPERATION_KEY, handler)).toBe(
      'lms.offline.preload.authorize',
    );
    expect(reflector.get(LMS_OFFLINE_RATE_BUCKET_KEY, handler)).toBe(
      'preload',
    );
  });
});

describe('FR-001: manifest query validation', () => {
  const validate = (q: Record<string, unknown>) =>
    validateSync(plainToInstance(LmsOfflineManifestQueryDto, q));

  it('requires the school and the registered device', () => {
    expect(validate({ device_id: 'dev-1' }).length).toBeGreaterThan(0);
    expect(validate({ organization_id: ORG }).length).toBeGreaterThan(0);
    expect(validate({ organization_id: ORG, device_id: 'dev-1' })).toEqual([]);
  });

  it('caps the page at 100 and requires a UUID cursor', () => {
    const base = { organization_id: ORG, device_id: 'dev-1' };
    expect(validate({ ...base, limit: '101' }).length).toBeGreaterThan(0);
    expect(validate({ ...base, limit: '0' }).length).toBeGreaterThan(0);
    expect(validate({ ...base, limit: '100' })).toEqual([]);
    expect(validate({ ...base, cursor: 'x' }).length).toBeGreaterThan(0);
  });
});

describe('FR-001 / US-69.1: manifest service', () => {
  let prisma: {
    lms_offline_leases: { findMany: jest.Mock };
    lms_offline_authorizations: { findMany: jest.Mock };
  };
  let audit: { log: jest.Mock };
  let capability: { has: jest.Mock };
  const query = { organization_id: ORG, device_id: 'dev-1' };

  const leaseRow = (over: Record<string, unknown> = {}) => ({
    id: LEASE_ID,
    authorization_id: AUTH_ID,
    byte_bound: BigInt(4096),
    expires_at: new Date(Date.now() + HOUR),
    revoked_at: null,
    superseded_at: null,
    ...over,
  });
  const authRow = (over: Record<string, unknown> = {}) => ({
    id: AUTH_ID,
    resource_kind: 'course_material',
    resource_id: RESOURCE,
    resource_version: 'v1',
    item_bound: 3,
    expires_at: new Date(Date.now() + 2 * HOUR),
    ...over,
  });

  const service = () =>
    new LmsOfflineManifestService(
      prisma as never,
      audit as unknown as AuditService,
      capability as never,
    );

  beforeEach(() => {
    prisma = {
      lms_offline_leases: { findMany: jest.fn().mockResolvedValue([]) },
      lms_offline_authorizations: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    audit = { log: jest.fn() };
    capability = { has: jest.fn().mockResolvedValue(true) };
  });

  it('denies by default: no grant answers 404 and reads no lease', async () => {
    capability.has.mockResolvedValue(false);
    let thrown: unknown;
    try {
      await service().list(actor, query);
    } catch (err) {
      thrown = err;
    }
    expect(codeOf(thrown)).toBe(ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND);
    expect(capability.has).toHaveBeenCalledWith(
      TENANT,
      ORG,
      ACTOR,
      'lms.offline.preload.authorize',
    );
    expect(prisma.lms_offline_leases.findMany).not.toHaveBeenCalled();
    expect(audit.log).toHaveBeenCalledTimes(1);
  });

  it('scopes every query by tenant, school and principal', async () => {
    prisma.lms_offline_leases.findMany.mockResolvedValue([leaseRow()]);
    prisma.lms_offline_authorizations.findMany.mockResolvedValue([authRow()]);
    await service().list(actor, { ...query, cursor: CURSOR, limit: 10 });
    const leaseArgs = prisma.lms_offline_leases.findMany.mock.calls[0][0];
    expect(leaseArgs.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      principal_id: ACTOR,
      device_id: 'dev-1',
      superseded_at: null,
      id: { gt: CURSOR },
    });
    expect(leaseArgs.take).toBe(11);
    expect(leaseArgs.orderBy).toEqual({ id: 'asc' });
    const authArgs =
      prisma.lms_offline_authorizations.findMany.mock.calls[0][0];
    expect(authArgs.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      principal_id: ACTOR,
      id: { in: [AUTH_ID] },
    });
  });

  it('returns a ready entry with bounds and no content, hash or custody', async () => {
    prisma.lms_offline_leases.findMany.mockResolvedValue([leaseRow()]);
    prisma.lms_offline_authorizations.findMany.mockResolvedValue([authRow()]);
    const page = await service().list(actor, query);
    expect(page.next_cursor).toBeNull();
    expect(page.items).toHaveLength(1);
    const entry = page.items[0];
    expect(entry).toMatchObject({
      lease_id: LEASE_ID,
      authorization_id: AUTH_ID,
      resource_kind: 'course_material',
      resource_id: RESOURCE,
      resource_version: 'v1',
      status: 'ready',
      byte_bound: 4096,
      item_bound: 3,
    });
    const keys = Object.keys(entry);
    for (const forbidden of [
      'content',
      'bytes',
      'url',
      'signed_url',
      'integrity_hash',
      'custody_key_ref',
    ]) {
      expect(keys).not.toContain(forbidden);
    }
  });

  it('reports revoked as locked and expired as expired, status-only', async () => {
    const revoked = leaseRow({ id: CURSOR, revoked_at: new Date() });
    const expired = leaseRow({ expires_at: new Date(Date.now() - 1000) });
    prisma.lms_offline_leases.findMany.mockResolvedValue([expired, revoked]);
    prisma.lms_offline_authorizations.findMany.mockResolvedValue([authRow()]);
    const page = await service().list(actor, query);
    expect(page.items.map((i) => i.status)).toEqual(['expired', 'locked']);
    for (const item of page.items) {
      expect(item.byte_bound).toBeNull();
      expect(item.item_bound).toBeNull();
    }
  });

  it('an expired authorization makes a live lease expired', () => {
    const now = new Date();
    expect(
      manifestStatus(
        leaseRow(),
        { expires_at: new Date(now.getTime() - 1) },
        now,
      ),
    ).toBe('expired');
  });

  it('drops a lease whose authorization is outside the exact scope', async () => {
    prisma.lms_offline_leases.findMany.mockResolvedValue([leaseRow()]);
    prisma.lms_offline_authorizations.findMany.mockResolvedValue([]);
    const page = await service().list(actor, query);
    expect(page.items).toEqual([]);
  });

  it('pages by keyset with next_cursor = last id of the page', async () => {
    const rows = Array.from({ length: 3 }, (_, i) =>
      leaseRow({ id: `0000000${i}-0000-4000-8000-000000000000` }),
    );
    prisma.lms_offline_leases.findMany.mockResolvedValue(rows);
    prisma.lms_offline_authorizations.findMany.mockResolvedValue([authRow()]);
    const page = await service().list(actor, { ...query, limit: 2 });
    expect(page.items).toHaveLength(2);
    expect(page.next_cursor).toBe(rows[1].id);
  });

  it('an empty page skips the authorization read', async () => {
    const page = await service().list(actor, query);
    expect(page).toEqual({ items: [], next_cursor: null });
    expect(prisma.lms_offline_authorizations.findMany).not.toHaveBeenCalled();
  });
});
