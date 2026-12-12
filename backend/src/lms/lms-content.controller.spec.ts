import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ValidationPipe, type ExecutionContext } from '@nestjs/common';
import { LmsContentController } from './lms-content.controller';
import { LmsContentPolicyService } from './lms-content-policy.service';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { LmsModule } from './lms.module';
import { LMS_CAPABILITY_METADATA_KEY } from '../common/capabilities/lms-content.capabilities';
import { LmsContentPolicySignDto } from './dto/lms-content.dto';

const TENANT = 't1';
const SCHOOL_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_B = '22222222-2222-4222-8222-222222222222';
const INTENT = '33333333-3333-4333-8333-333333333333';
const KEY = 'sign-policy-0001';

interface StoredPolicy {
  id: string;
  tenant_id: string;
  organization_id: string;
  version_no: number;
  categories: string[];
  locales: string[];
  description_min_chars: number;
  description_max_chars: number;
  review_separation_required: boolean;
  signed_by: string;
  intent_id: string;
  created_at: Date;
}

const matches = (row: StoredPolicy, where: Record<string, unknown>) =>
  Object.entries(where).every(
    ([field, value]) => row[field as keyof StoredPolicy] === value,
  );

function build(rows: StoredPolicy[] = []) {
  const audit: unknown[] = [];
  const table = {
    findFirst: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        [...rows]
          .filter((row) => matches(row, where))
          .sort((a, b) => b.version_no - a.version_no)[0] ?? null,
    ),
    create: jest.fn(
      async ({ data }: { data: Omit<StoredPolicy, 'id' | 'created_at'> }) => {
        const row: StoredPolicy = {
          ...data,
          id: `policy-${rows.length + 1}`,
          created_at: new Date('2026-11-12T00:00:00Z'),
        };
        rows.push(row);
        return row;
      },
    ),
  };
  const prisma: any = {
    lms_content_policies: table,
    organizations: {
      findFirst: jest.fn(
        async ({ where }: { where: { id: string; tenant_id: string } }) =>
          where.tenant_id === TENANT && [SCHOOL_A, SCHOOL_B].includes(where.id)
            ? { id: where.id }
            : null,
      ),
    },
    ...auditFactsFake(),
    audit_logs: {
      create: jest.fn(async ({ data }: { data: unknown }) => audit.push(data)),
    },
  };
  prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  const controller = new LmsContentController(
    new LmsContentPolicyService(prisma),
  );
  return { controller, prisma, rows, audit };
}

/** A principal admitted by RolesGuard as a school-A principal only. */
const req = (userId = 'principal-a'): any => ({
  user: { sub: userId, tenant_id: TENANT },
  organizationScope: { tenantWide: false, organizationIds: [SCHOOL_A] },
});

const body = (
  over: Partial<LmsContentPolicySignDto> = {},
): LmsContentPolicySignDto => ({
  organization_id: SCHOOL_A,
  base_version: 0,
  intent_id: INTENT,
  categories: ['notes', 'worksheet'],
  locales: ['en', 'sw'],
  description_min_chars: 0,
  description_max_chars: 500,
  review_separation_required: true,
  ...over,
});

function contextFor(
  handler: keyof LmsContentController,
  tenantId = TENANT,
): ExecutionContext {
  return {
    getHandler: () => LmsContentController.prototype[handler],
    getClass: () => LmsContentController,
    switchToHttp: () => ({
      getRequest: () => ({ user: { tenant_id: tenantId } }),
    }),
  } as unknown as ExecutionContext;
}

describe('LmsContentController (FR-006 / US-66.3 school-signed content policy)', () => {
  it('FR-006: every route sits behind LmsCapabilityGuard for materials and the controller is registered', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      LmsContentController,
    ) as unknown[];
    expect(guards).toContain(LmsCapabilityGuard);
    expect(
      Reflect.getMetadata(LMS_CAPABILITY_METADATA_KEY, LmsContentController),
    ).toBe('materials');
    expect(Reflect.getMetadata('controllers', LmsModule)).toContain(
      LmsContentController,
    );
    expect(Reflect.getMetadata('providers', LmsModule)).toContain(
      LmsContentPolicyService,
    );
  });

  it('FR-006: a tenant whose profile does not enable materials gets 404 RELEASE.OPERATION.DISABLED before any domain read', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue([
        { capability: 'assessment', enabled: true, outcome_id: 'OUT-1' },
      ]);
    const guard = new LmsCapabilityGuard(new Reflector(), {
      lms_capability_profile: { findMany },
    } as never);
    for (const handler of [
      'currentPolicy',
      'signPolicy',
      'sourceRules',
    ] as const) {
      await expect(
        guard.canActivate(contextFor(handler)),
      ).rejects.toMatchObject({
        status: 404,
        response: { code: 'RELEASE.OPERATION.DISABLED' },
      });
    }
  });

  it('FR-006 / LB-07: with no signed policy the read is refused, never defaulted', async () => {
    const { controller } = build();
    await expect(
      controller.currentPolicy(req(), { organization_id: SCHOOL_A }),
    ).rejects.toMatchObject({
      status: 409,
      response: { code: 'LMS.CONTENT_POLICY.NOT_CONFIGURED' },
    });
  });

  it('FR-006: signing version 1 then reading returns the signed value, tenant AND school predicated, with an in-transaction audit row', async () => {
    const { controller, prisma, audit } = build();
    const signed = await controller.signPolicy(req(), body(), KEY);
    expect(signed).toMatchObject({
      organization_id: SCHOOL_A,
      version_no: 1,
      categories: ['notes', 'worksheet'],
    });
    const read = await controller.currentPolicy(req(), {
      organization_id: SCHOOL_A,
    });
    expect(read.version_no).toBe(1);
    const readWhere =
      prisma.lms_content_policies.findFirst.mock.calls.at(-1)[0].where;
    expect(readWhere).toEqual({ tenant_id: TENANT, organization_id: SCHOOL_A });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(audit).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        action: 'LMS_CONTENT_POLICY_SIGNED',
        school_id: SCHOOL_A,
      }),
    ]);
  });

  it('FR-006: an invalid policy (duplicate categories, markup) is refused with LMS.CONTENT_POLICY.INVALID', async () => {
    const { controller, rows } = build();
    await expect(
      controller.signPolicy(
        req(),
        body({ categories: ['Notes', 'notes'] }),
        KEY,
      ),
    ).rejects.toMatchObject({
      status: 400,
      response: { code: 'LMS.CONTENT_POLICY.INVALID' },
    });
    await expect(
      controller.signPolicy(
        req(),
        body({ categories: ['<script>x</script>'] }),
        KEY,
      ),
    ).rejects.toMatchObject({
      status: 400,
      response: { code: 'LMS.CONTENT_POLICY.INVALID' },
    });
    expect(rows).toEqual([]);
  });

  it('US-66.3: a stale base_version answers 409 LMS.CONTENT_POLICY.VERSION_CONFLICT and writes nothing', async () => {
    const { controller, rows } = build();
    await controller.signPolicy(req(), body(), KEY);
    await expect(
      controller.signPolicy(
        req(),
        body({
          intent_id: '44444444-4444-4444-8444-444444444444',
          base_version: 0,
        }),
        'sign-policy-0002',
      ),
    ).rejects.toMatchObject({
      status: 409,
      response: { code: 'LMS.CONTENT_POLICY.VERSION_CONFLICT' },
    });
    expect(rows).toHaveLength(1);
  });

  it('US-66.3: replaying the same intent returns the original version and signs nothing new', async () => {
    const { controller, rows } = build();
    const first = await controller.signPolicy(req(), body(), KEY);
    const replay = await controller.signPolicy(req(), body(), KEY);
    expect(replay).toEqual(first);
    expect(rows).toHaveLength(1);
  });

  it('US-66.3: reusing an intent with a different body is IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST', async () => {
    const { controller, rows } = build();
    await controller.signPolicy(req(), body(), KEY);
    await expect(
      controller.signPolicy(req(), body({ categories: ['notes'] }), KEY),
    ).rejects.toMatchObject({
      status: 409,
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    await expect(
      controller.signPolicy(req('principal-other'), body(), KEY),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(rows).toHaveLength(1);
  });

  it('FR-006: a school outside the caller scope answers 404 for read and sign (no existence leak)', async () => {
    const { controller, rows } = build();
    await expect(
      controller.currentPolicy(req(), { organization_id: SCHOOL_B }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      controller.signPolicy(req(), body({ organization_id: SCHOOL_B }), KEY),
    ).rejects.toMatchObject({ status: 404 });
    expect(rows).toEqual([]);
  });

  it('FR-006: a missing or malformed Idempotency-Key is refused before the service runs', async () => {
    const { controller, prisma } = build();
    await expect(
      controller.signPolicy(req(), body(), undefined),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      controller.signPolicy(req(), body(), 'short'),
    ).rejects.toMatchObject({ status: 400 });
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('FR-006: the sign DTO refuses unknown fields such as a caller-chosen tenant_id', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    await expect(
      pipe.transform(
        { ...body(), tenant_id: 'other' },
        { type: 'body', metatype: LmsContentPolicySignDto },
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('FR-008: source rules list each material type with its allowed source kinds', () => {
    const { controller } = build();
    const { rules } = controller.sourceRules();
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) {
      expect(
        rule.allowed_sources.every((s) => s === 'object' || s === 'external'),
      ).toBe(true);
    }
  });
});
