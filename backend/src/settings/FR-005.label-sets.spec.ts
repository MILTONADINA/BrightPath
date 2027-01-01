/**
 * FR-005 (BP-LOCALE-DEMOGRAPHICS-001 / BP-LOCALE-DEMOGRAPHICS-AC-001):
 * sensitive demographic labels are configurable and purpose-minimized, never
 * authorization proxies, and the label-set mutation is idempotent.
 * Prisma is mocked in the style of country-profiles.controller.spec.ts.
 * Written, not run (owner order 2026-11-10).
 */
import 'reflect-metadata';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { lastValueFrom, of } from 'rxjs';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { Request } from 'express';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import type { PrismaService } from '../prisma/prisma.service';
import { CountryProfilesController } from './country-profiles.controller';
import { CountryProfilesService } from './country-profiles.service';
import {
  updateLabelSet,
  type CountryProfilePrincipal,
} from './country-profiles.helper';
import {
  NOT_RECORDED_LABEL,
  validateLabelFieldRequirement,
  validateLabelSet,
} from './country-profiles-locale.helper';
import { CountryProfileUpdateLabelSetDto } from './dto/country-profiles.dto';

/** A roster that names nobody. */
const nobody = {
  decide: () =>
    Promise.resolve({
      granted: false as const,
      reason: 'ROSTER_UNAVAILABLE' as const,
    }),
};

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';

const principal: CountryProfilePrincipal = {
  tenantId: TENANT,
  actorId: ACTOR,
  organizationId: ORG,
};

const body = (over: Record<string, unknown> = {}) => ({
  label_set: 'GENDER' as const,
  values: ['Female', 'Male', 'Another identity', NOT_RECORDED_LABEL],
  purpose_ref: 'PURPOSE-HEALTH-REPORTING-1',
  intent_id: INTENT,
  ...over,
});

function makePrisma() {
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: ORG }]),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: ORG }) },
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    profiles: { findFirst: jest.fn().mockResolvedValue(null) },
    tenant_label_sets: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    tenant_country_profile_selections: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    country_profile_versions: { findUnique: jest.fn() },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    (work: (tx: typeof prisma) => unknown) => work(prisma),
  );
  prisma.tenant_label_sets.create.mockImplementation(
    ({ data }: { data: Record<string, unknown> }) => ({
      id: 'label-1',
      created_at: new Date(),
      ...data,
    }),
  );
  return prisma;
}

const asPrisma = (prisma: ReturnType<typeof makePrisma>) =>
  prisma as unknown as PrismaService;

describe('FR-005 purpose-bound sensitive label sets', () => {
  describe('PUT /settings/locale/labels requires purpose_ref', () => {
    it('the DTO rejects a missing or empty purpose_ref', () => {
      for (const purpose of [undefined, '']) {
        const dto = plainToInstance(
          CountryProfileUpdateLabelSetDto,
          body({ purpose_ref: purpose }),
        );
        const errors = validateSync(dto);
        expect(errors.map((e) => e.property)).toContain('purpose_ref');
      }
      expect(
        validateSync(plainToInstance(CountryProfileUpdateLabelSetDto, body())),
      ).toEqual([]);
    });

    it('validateLabelSet refuses a set without purpose and a binary set without NOT_RECORDED', () => {
      expect(
        validateLabelSet(
          {
            label_set: 'GENDER',
            values: ['Female', 'Male'],
            purpose_ref: null,
          },
          ['GENDER'],
        ),
      ).toEqual(
        expect.arrayContaining([
          'LABEL_PURPOSE_REQUIRED',
          'LABEL_NOT_RECORDED_MISSING',
        ]),
      );
      expect(validateLabelSet(body(), ['GENDER'])).toEqual([]);
    });

    it.each(['GENDER', 'RELIGION', 'DISABILITY', 'FAMILY_RELATIONSHIP'])(
      'a required %s field without a purpose is rejected at configuration time',
      (labelSet) => {
        expect(
          validateLabelFieldRequirement({
            label_set: labelSet,
            required: true,
          }),
        ).toEqual(['LABEL_REQUIRED_WITHOUT_PURPOSE']);
        expect(
          validateLabelFieldRequirement({
            label_set: labelSet,
            required: true,
            purpose_ref: '  ',
          }),
        ).toEqual(['LABEL_REQUIRED_WITHOUT_PURPOSE']);
        expect(
          validateLabelFieldRequirement({
            label_set: labelSet,
            required: true,
            purpose_ref: 'P-1',
          }),
        ).toEqual([]);
        expect(
          validateLabelFieldRequirement({
            label_set: labelSet,
            required: false,
          }),
        ).toEqual([]);
      },
    );

    it('a purpose-less write is refused before any transaction or audit row', () => {
      const prisma = makePrisma();
      expect(() =>
        updateLabelSet(
          asPrisma(prisma),
          principal,
          ['GENDER'],
          body({ purpose_ref: '' }),
        ),
      ).toThrow(expect.objectContaining({ code: 'LOCALE.LABEL_SET.INVALID' }));
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    });
  });

  describe('tenant and organization predicates', () => {
    it('every label-set Prisma call carries tenant_id and organization_id', async () => {
      const prisma = makePrisma();
      await updateLabelSet(asPrisma(prisma), principal, ['GENDER'], body());
      for (const [args] of prisma.tenant_label_sets.findFirst.mock.calls) {
        expect(args.where).toMatchObject({
          tenant_id: TENANT,
          organization_id: ORG,
        });
      }
      expect(prisma.tenant_label_sets.findFirst).toHaveBeenCalledTimes(2);
      expect(
        prisma.tenant_label_sets.create.mock.calls[0][0].data,
      ).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
        purpose_ref: 'PURPOSE-HEALTH-REPORTING-1',
        version: 1,
      });
      expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
        tenant_id: TENANT,
        school_id: ORG,
      });
    });
  });

  describe('idempotency', () => {
    it('the same intent_id with the same body returns the stored version without a second write', async () => {
      const prisma = makePrisma();
      const stored = {
        id: 'label-1',
        tenant_id: TENANT,
        organization_id: ORG,
        label_set: 'GENDER',
        values: body().values,
        purpose_ref: body().purpose_ref,
        version: 1,
        intent_id: INTENT,
        created_at: new Date(),
      };
      prisma.tenant_label_sets.findFirst.mockResolvedValueOnce(stored);
      await expect(
        updateLabelSet(asPrisma(prisma), principal, ['GENDER'], body()),
      ).resolves.toMatchObject({ id: 'label-1', version: 1 });
      expect(prisma.tenant_label_sets.create).not.toHaveBeenCalled();
      expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    });

    it('the same intent_id with a different body is a conflict, never a second version', async () => {
      const prisma = makePrisma();
      const stored = {
        id: 'label-1',
        tenant_id: TENANT,
        organization_id: ORG,
        label_set: 'GENDER',
        values: body().values,
        purpose_ref: body().purpose_ref,
        version: 1,
        intent_id: INTENT,
        created_at: new Date(),
      };
      prisma.tenant_label_sets.findFirst.mockResolvedValueOnce(stored);
      await expect(
        updateLabelSet(
          asPrisma(prisma),
          principal,
          ['GENDER'],
          body({ values: ['Woman', 'Man', NOT_RECORDED_LABEL] }),
        ),
      ).rejects.toMatchObject({ code: 'COUNTRY_PROFILE.INTENT.CONFLICT' });
      expect(prisma.tenant_label_sets.create).not.toHaveBeenCalled();
    });

    it('the shared IdempotencyInterceptor answers IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST for a reused key', async () => {
      const store = new Map<string, { response: unknown; expires_at: Date }>();
      const idempotency_keys = {
        create: jest.fn(
          ({
            data,
          }: {
            data: { key: string; response: unknown; expires_at: Date };
          }) => {
            if (store.has(data.key))
              return Promise.reject(
                Object.assign(new Error('unique'), { code: 'P2002' }),
              );
            store.set(data.key, {
              response: data.response,
              expires_at: data.expires_at,
            });
            return Promise.resolve({});
          },
        ),
        findFirst: jest.fn(({ where }: { where: { key: string } }) =>
          Promise.resolve(store.get(where.key) ?? null),
        ),
        update: jest.fn(
          ({
            where,
            data,
          }: {
            where: { key: string };
            data: Record<string, unknown>;
          }) => {
            store.set(where.key, {
              ...(store.get(where.key) as {
                response: unknown;
                expires_at: Date;
              }),
              ...data,
            });
            return Promise.resolve({});
          },
        ),
        updateMany: jest.fn(
          ({
            where,
            data,
          }: {
            where: { key: string };
            data: Record<string, unknown>;
          }) => {
            const row = store.get(where.key);
            if (!row) return Promise.resolve({ count: 0 });
            store.set(where.key, { ...row, ...data });
            return Promise.resolve({ count: 1 });
          },
        ),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      };
      const interceptor = new IdempotencyInterceptor({
        idempotency_keys,
      } as unknown as PrismaService);
      const context = (requestBody: unknown): ExecutionContext =>
        ({
          switchToHttp: () => ({
            getRequest: () => ({
              method: 'PUT',
              headers: { 'idempotency-key': 'label-key-1' },
              path: '/api/v1/settings/locale/labels',
              user: { sub: ACTOR, tenant_id: TENANT },
              body: requestBody,
              query: {},
              params: {},
            }),
          }),
          getHandler: () => CountryProfilesController.prototype.updateLabels,
          getClass: () => CountryProfilesController,
        }) as unknown as ExecutionContext;
      const handler = (result: unknown): CallHandler => ({
        handle: () => of(result),
      });

      await expect(
        lastValueFrom(
          interceptor.intercept(context(body()), handler({ version: 1 })),
        ),
      ).resolves.toEqual({ version: 1 });
      const second = jest.fn().mockReturnValue(of({ version: 2 }));
      await expect(
        lastValueFrom(
          interceptor.intercept(
            context(body({ purpose_ref: 'PURPOSE-OTHER' })),
            { handle: second },
          ),
        ),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        }),
      });
      expect(second).not.toHaveBeenCalled();
    });
  });

  describe('labels never become authorization or adverse-decision proxies', () => {
    it('a capability denial is decided without reading any label set', async () => {
      const prisma = makePrisma();
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'principal', organization_id: ORG },
      ]);
      const controller = new CountryProfilesController(
        new CountryProfilesService(asPrisma(prisma), nobody),
      );
      const req = {
        user: { sub: ACTOR, tenant_id: TENANT },
      } as unknown as Request;
      await expect(
        controller.updateLabels(req, body(), ORG),
      ).rejects.toMatchObject({
        code: 'COUNTRY_PROFILE.CAPABILITY.REQUIRED',
      });
      expect(prisma.tenant_label_sets.findFirst).not.toHaveBeenCalled();
      expect(prisma.tenant_label_sets.create).not.toHaveBeenCalled();
    });

    it('no authorization or capability source reads tenant_label_sets or label values', () => {
      const roots = [
        path.join(__dirname, '..', 'auth'),
        path.join(__dirname, '..', 'common', 'capabilities'),
      ];
      const offenders: string[] = [];
      const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(full);
          else if (
            entry.name.endsWith('.ts') &&
            !entry.name.endsWith('.spec.ts')
          ) {
            if (
              /tenant_label_sets|label_set/.test(fs.readFileSync(full, 'utf8'))
            )
              offenders.push(full);
          }
        }
      };
      roots.filter((root) => fs.existsSync(root)).forEach(walk);
      expect(offenders).toEqual([]);
    });
  });
});
