import {
  ArgumentMetadata,
  ExecutionContext,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ErrorCode } from '../common/errors/error-codes';
import {
  DENY_ALL_ALUMNI_OEC_GRANTS,
  UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS,
  type AlumniOecCapability,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import type { AlumniEventOpsPorts } from './alumni-event-ops.ports';
import { AlumniEventModelController } from './alumni-event-model.controller';
import { feature48EventOps } from './alumni-event-ops-feature48.spec-helper';
import { RolesGuard } from '../auth/roles.guard';
import {
  ALUMNI_OEC_FLAG_KEY,
  AlumniOecReleaseGuard,
} from './alumni-oec-release.guard';
import {
  AlumniEventOpsDispatchDto,
  AlumniEventOpsIntentDto,
} from './dto/alumni-event-operations.dto';

/**
 * US-48.5 — Publish events and invitations to a server-derived audience
 * (AC BP-BLUEPRINT-0712-AC-001). Route-level behaviour: flag first, a client
 * all-alumni filter is a 400, deny-by-default grants refuse, and the operator
 * response carries the minimum projection only.
 */

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const RULE = '44444444-4444-4444-8444-444444444444';

const codeOf = async (run: () => unknown) => {
  try {
    await run();
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

const req = () =>
  ({
    user: { tenant_id: T, sub: 'creator-1' },
    organizationScope: { tenantWide: false, organizationIds: [ORG] },
  }) as never;

function harness(caps: AlumniOecCapability[] | null, withdrawn: string[] = []) {
  const publications: Array<Record<string, unknown>> = [];
  const invitations: Array<Record<string, unknown>> = [];
  const keys: Array<Record<string, unknown>> = [];
  const audits: Array<Record<string, unknown>> = [];
  const hit = (row: Record<string, unknown>, where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) =>
      v && typeof v === 'object' && 'gte' in v
        ? (row[k] as number) >= (v as { gte: number }).gte
        : v && typeof v === 'object' && 'lt' in v
          ? (row[k] as number) < (v as { lt: number }).lt
          : row[k] === v,
    );
  const client = {
    alumni_event_publications: {
      findFirst: jest.fn(
        async ({ where }) => publications.find((p) => hit(p, where)) ?? null,
      ),
      create: jest.fn(
        async ({ data }) => (
          publications.push({ id: 'pub-1', ...data }),
          publications.at(-1)
        ),
      ),
      updateMany: jest.fn(async () => ({ count: 0 })),
    },
    alumni_event_invitations: {
      createMany: jest.fn(async ({ data }) => {
        data.forEach((d: Record<string, unknown>, i: number) =>
          invitations.push({
            id: `inv-${i + 1}`,
            created_at: new Date(),
            ...d,
          }),
        );
        return { count: data.length };
      }),
      findMany: jest.fn(async ({ where, take }) =>
        invitations.filter((r) => hit(r, where)).slice(0, take),
      ),
      updateMany: jest.fn(async ({ where, data }) => {
        const rows = invitations.filter((r) => hit(r, where));
        rows.forEach((r) => Object.assign(r, data));
        return { count: rows.length };
      }),
      count: jest.fn(
        async ({ where }) => invitations.filter((r) => hit(r, where)).length,
      ),
    },
    idempotency_keys: {
      findFirst: jest.fn(
        async ({ where }) => keys.find((k) => k.key === where.key) ?? null,
      ),
      create: jest.fn(async ({ data }) => keys.push(data)),
      deleteMany: jest.fn(async () => ({ count: 0 })),
    },
  };
  const prisma = {
    ...client,
    $transaction: jest.fn(async (fn: (tx: typeof client) => unknown) =>
      fn(client),
    ),
  };
  const audit = {
    logAwait: jest.fn(
      async (entry: Record<string, unknown>) => void audits.push(entry),
    ),
  };
  const ports: AlumniEventOpsPorts = {
    eventVersion: jest.fn(async () => ({
      id: 'ev-3',
      version: 3,
      state: 'APPROVED',
      audienceRuleVersionId: RULE,
      windowStart: new Date('2026-12-01T00:00:00Z'),
      windowEnd: new Date('2026-12-02T00:00:00Z'),
      capacity: 40,
      providerSessionRef: null,
    })),
    deriveAudience: jest.fn(async () => ['r-1', 'r-2']),
    providerAdmitted: () => false,
    communicationConsent: jest.fn(async (_t, _o, id: string) =>
      withdrawn.includes(id) ? null : { receiptId: `rc-${id}` },
    ),
    mediaConsentCurrent: async () => false,
    thanksPurposeApproval: async () => null,
    deliver: jest.fn(async () => 'SENT' as const),
  };
  const grants =
    caps === null
      ? DENY_ALL_ALUMNI_OEC_GRANTS
      : { capabilitiesFor: async () => new Set(caps) };
  const controller = feature48EventOps(prisma, audit, grants, ports);
  return { controller, prisma, ports, publications, invitations, audits };
}

const body = { intent_id: 'intent-publish-1', organization_id: ORG };

describe('US-48.5 publish events and invitations to a server-derived audience', () => {
  it('OP-DEDUP-ALUMNI the surviving feature 46 publish is gated by alumni.eventops.enabled and answers the disabled response first', () => {
    const handler = AlumniEventModelController.prototype.publish;
    expect(Reflect.getMetadata(ALUMNI_OEC_FLAG_KEY, handler)).toBe(
      'alumni.eventops.enabled',
    );
    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toEqual(
      expect.arrayContaining([AlumniOecReleaseGuard, RolesGuard]),
    );
    const guard = new AlumniOecReleaseGuard(
      new Reflector(),
      UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS,
    );
    const ctx = {
      getHandler: () => handler,
      getClass: () => AlumniEventModelController,
    } as unknown as ExecutionContext;
    expect(() => guard.canActivate(ctx)).toThrow();
  });

  it('OP-DEDUP-ALUMNI the surviving feature 46 publish refuses an all-alumni query filter before any domain read', async () => {
    const model = { deps: { prisma: { $transaction: jest.fn() } } };
    const controller = new AlumniEventModelController(model as never);
    expect(
      await codeOf(() =>
        controller.publish(
          EVENT,
          3,
          { intent_id: 'i' } as never,
          { audience: 'ALL' } as never,
          req(),
        ),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    expect(model.deps.prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    [AlumniEventOpsIntentDto, { ...body, audience: 'ALL_ALUMNI' }],
    [AlumniEventOpsIntentDto, { ...body, all_alumni: true }],
    [
      AlumniEventOpsDispatchDto,
      {
        ...body,
        publication_id: '66666666-6666-4666-8666-666666666666',
        recipient_ids: ['r-1'],
      },
    ],
  ])(
    'refuses a client audience or all-alumni filter with 400 (%p)',
    async (metatype, value) => {
      const pipe = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
      await expect(
        pipe.transform(value, { type: 'body', metatype } as ArgumentMetadata),
      ).rejects.toMatchObject({ status: 400 });
    },
  );

  it('refuses an all-alumni query filter before any domain read', async () => {
    const { controller, prisma } = harness(['alumni.event.publish']);
    expect(
      await codeOf(() =>
        controller.publish(
          { id: EVENT, v: 3 },
          body,
          { audience: 'ALL' },
          req(),
        ),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    expect(prisma.alumni_event_publications.findFirst).not.toHaveBeenCalled();
  });

  it('deny-by-default grants refuse publication and create nothing', async () => {
    const { controller, prisma, ports } = harness(null);
    expect(
      await codeOf(() =>
        controller.publish({ id: EVENT, v: 3 }, body, {}, req()),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(ports.eventVersion).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('publishes, then denies the withdrawn recipient at dispatch without changing publication or inventing settlement', async () => {
    const { controller, publications, invitations, audits } = harness(
      ['alumni.event.publish'],
      ['r-2'],
    );
    const published = await controller.publish(
      { id: EVENT, v: 3 },
      body,
      {},
      req(),
    );
    expect(published).toMatchObject({
      event_version: 3,
      audience_size: 2,
      capacity: 40,
      state: 'PUBLISHED',
    });
    expect(Object.keys(published).sort()).toEqual([
      'audience_size',
      'capacity',
      'event_id',
      'event_version',
      'publication_id',
      'published_at',
      'state',
      'window_end',
      'window_start',
    ]);
    const snapshot = { ...publications[0] };
    const dispatched = await controller.dispatch(
      { id: EVENT },
      {
        intent_id: 'intent-dispatch-1',
        organization_id: ORG,
        publication_id: published.publication_id,
      },
      {},
      req(),
    );
    expect(dispatched).toMatchObject({
      dispatched: 1,
      denied: 1,
      denial_code: ErrorCode.ALUMNI_CONSENT_MISSING,
    });
    expect(JSON.stringify(dispatched)).not.toMatch(/r-1|r-2/);
    expect(publications[0]).toEqual(snapshot);
    expect(invitations.map((i) => i.state).sort()).toEqual([
      'DENIED',
      'DISPATCHED',
    ]);
    expect(
      audits.some(
        (a) =>
          (a.changes as { signal?: string })?.signal ===
          'alumni_invitation_denied',
      ),
    ).toBe(true);
    expect(audits.some((a) => /settle|fee/i.test(String(a.resourceType)))).toBe(
      false,
    );
  });

  it('an out-of-scope school answers 404 without a domain read', async () => {
    const { controller, prisma } = harness(['alumni.event.publish']);
    const other = {
      ...body,
      organization_id: '77777777-7777-4777-8777-777777777777',
    };
    expect(
      await codeOf(() =>
        controller.publish({ id: EVENT, v: 3 }, other, {}, req()),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(prisma.alumni_event_publications.findFirst).not.toHaveBeenCalled();
  });
});
