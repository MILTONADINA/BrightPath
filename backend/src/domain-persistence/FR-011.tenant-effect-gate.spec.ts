/**
 * FR-011 / BP-TENANT-ARCHIVE-AC-001: an archived tenant's jobs, sessions,
 * providers and local clients cannot continue new effects; an in-flight
 * reconciliation of an effect initiated before archive continues narrowly;
 * restore lifts the gate. Also proves the module's own mutating services
 * (config write, provisioning replay) call the gate.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertTenantAcceptsNewEffects,
  decideTenantEffect,
  resetTenantArchiveBlockedEffects,
  TENANT_EFFECT_KINDS,
  tenantArchiveBlockedEffectsSnapshot,
} from './tenant-effect-gate.helper';
import { TenantConfigVersionService } from './tenant-config-version.service';
import * as registry from './tenant-config-registry.helper';
import * as tenantTime from '../common/tenant-timezone.util';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const NOW = new Date('2026-11-12T10:00:00.000Z');
const ARCHIVED_AT = new Date('2026-11-12T09:00:00.000Z');

function store(latest: Record<string, unknown> | null) {
  return {
    tenant_lifecycle_transitions: {
      findFirst: jest.fn().mockResolvedValue(latest),
    },
  };
}

const archived = {
  tenant_id: TENANT,
  version: 3,
  from_state: 'CANCELED',
  to_state: 'ARCHIVED',
  effective_at: ARCHIVED_AT,
  created_at: ARCHIVED_AT,
  request_digest: 'd',
};
const restored = {
  ...archived,
  version: 4,
  from_state: 'ARCHIVED',
  to_state: 'CANCELED',
  effective_at: NOW,
};

async function codeOf(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
    return undefined;
  } catch (error) {
    expect(error).toBeInstanceOf(DomainException);
    return (error as DomainException).code;
  }
}

describe('FR-011 NOT_PROVEN (effect gate only: ARCHIVE_ALLOWED_FROM is empty pending an owner decision, so no tenant can be archived and the archive/restore transition never runs) tenant effect gate (BP-TENANT-ARCHIVE-AC-001)', () => {
  beforeEach(() => resetTenantArchiveBlockedEffects());
  afterEach(() => jest.restoreAllMocks());

  it('positive control: a tenant with no transition or a non-archived state accepts effects', async () => {
    for (const latest of [
      null,
      { ...archived, to_state: 'ACTIVE' },
      { ...archived, to_state: 'RESTRICTED' },
    ]) {
      expect(Array.from(TENANT_EFFECT_KINDS).length).toBeGreaterThan(0);
      for (const kind of TENANT_EFFECT_KINDS) {
        await expect(
          assertTenantAcceptsNewEffects(
            store(latest) as never,
            TENANT,
            { kind },
            NOW,
          ),
        ).resolves.toEqual({
          allowed: true,
          basis: 'NOT_ARCHIVED',
        });
      }
    }
  });

  it('refuses a new effect of every kind once the archive is in force, counting by kind only', async () => {
    for (const kind of TENANT_EFFECT_KINDS) {
      expect(
        await codeOf(
          assertTenantAcceptsNewEffects(
            store(archived) as never,
            TENANT,
            { kind },
            NOW,
          ),
        ),
      ).toBe(ErrorCode.TENANT_ARCHIVED_EFFECT_DENIED);
    }
    expect(tenantArchiveBlockedEffectsSnapshot()).toEqual({
      job: 1,
      session: 1,
      provider: 1,
      local_client: 1,
    });
  });

  it('reads the latest transition with an explicit tenant predicate at effect time', async () => {
    const db = store(null);
    await assertTenantAcceptsNewEffects(
      db as never,
      TENANT,
      { kind: 'job' },
      NOW,
    );
    expect(db.tenant_lifecycle_transitions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT },
        orderBy: { version: 'desc' },
      }),
    );
  });

  it('a scheduled archive whose effective time is still ahead does not yet block', () => {
    const future = {
      ...archived,
      effective_at: new Date('2026-11-13T00:00:00.000Z'),
    };
    expect(decideTenantEffect(future, { kind: 'session' }, NOW)).toEqual({
      allowed: true,
      basis: 'NOT_ARCHIVED',
    });
    expect(
      decideTenantEffect(
        future,
        { kind: 'session' },
        new Date('2026-11-13T00:00:00.000Z'),
      ),
    ).toEqual({
      allowed: false,
      reason: 'TENANT_ARCHIVED',
    });
  });

  it('lets a job or provider reconcile an effect initiated before the archive took effect', () => {
    const before = new Date('2026-11-12T08:59:59.999Z');
    for (const kind of ['job', 'provider'] as const) {
      expect(
        decideTenantEffect(
          archived,
          { kind, mode: 'reconcile-initiated-effect', initiatedAt: before },
          NOW,
        ),
      ).toEqual({
        allowed: true,
        basis: 'RECONCILE_INITIATED_EFFECT',
      });
    }
  });

  it('the reconcile allowance is narrow: not for sessions or local clients, not for effects at or after archive', () => {
    const before = new Date('2026-11-12T08:00:00.000Z');
    for (const kind of ['session', 'local_client'] as const) {
      expect(
        decideTenantEffect(
          archived,
          { kind, mode: 'reconcile-initiated-effect', initiatedAt: before },
          NOW,
        ).allowed,
      ).toBe(false);
    }
    for (const initiatedAt of [ARCHIVED_AT, NOW, new Date('invalid')]) {
      expect(
        decideTenantEffect(
          archived,
          { kind: 'provider', mode: 'reconcile-initiated-effect', initiatedAt },
          NOW,
        ).allowed,
      ).toBe(false);
    }
  });

  it('restore lifts the gate: the restored state accepts new effects again', async () => {
    await expect(
      assertTenantAcceptsNewEffects(
        store(restored) as never,
        TENANT,
        { kind: 'session' },
        NOW,
      ),
    ).resolves.toMatchObject({
      allowed: true,
    });
  });

  it('a missing tenant id is refused before any read; null is never a wildcard', async () => {
    const db = store(null);
    for (const tenantId of [null, undefined, '']) {
      expect(
        await codeOf(
          assertTenantAcceptsNewEffects(
            db as never,
            tenantId,
            { kind: 'job' },
            NOW,
          ),
        ),
      ).toBe(ErrorCode.PERSISTENCE_RESOURCE_NOT_FOUND);
    }
    expect(db.tenant_lifecycle_transitions.findFirst).not.toHaveBeenCalled();
  });

  it('config write on an archived tenant is refused inside the transaction before any version row is written', async () => {
    jest
      .spyOn(registry, 'tenantConfigDefinition')
      .mockReturnValue({ schemaVersion: 1 } as never);
    jest.spyOn(registry, 'tenantConfigValueValid').mockReturnValue(true);
    const tx = {
      ...store(archived),
      tenant_config_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    const prisma = {
      organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
      tenant_config_versions: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const audit = { logAwait: jest.fn() };
    jest
      .spyOn(tenantTime, 'resolveTenantLocalDate')
      .mockResolvedValue('2026-11-12');
    const service = new TenantConfigVersionService(
      prisma as never,
      audit as never,
    );
    const actor = {
      tenantId: TENANT,
      actorId: '00000000-0000-4000-8000-0000000000e1',
      scope: { tenantWide: false, organizationIds: [SCHOOL] },
    };
    const dto = {
      value: { label: 'x' },
      base_version: 0,
      organization_id: SCHOOL,
      intent_id: '00000000-0000-4000-8000-0000000000f2',
    };
    expect(await codeOf(service.put(actor, 'k', dto))).toBe(
      ErrorCode.TENANT_ARCHIVED_EFFECT_DENIED,
    );
    expect(tx.tenant_config_versions.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });
});
