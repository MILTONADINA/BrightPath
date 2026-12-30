import { HttpException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { GdprController } from './gdpr.controller';
import { GdprService } from './gdpr.service';
import { GdprConsentsService } from './gdpr-consents.service';
import { GdprDataService } from './gdpr-data.service';
import { GdprErasureService } from './gdpr-erasure.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { CreateConsentDto } from './dto/create-consent.dto';
import { consentMemory } from './gdpr-consent-memory.spec-helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const A = '20000000-0000-4000-8000-000000000001';
const B = '20000000-0000-4000-8000-000000000002';
const FOREIGN = '20000000-0000-4000-8000-000000000003';
const ABSENT = '20000000-0000-4000-8000-000000000004';
const CONSENT_A = '30000000-0000-4000-8000-000000000001';
const CONSENT_B = '30000000-0000-4000-8000-000000000002';
const SETTINGS = '30000000-0000-4000-8000-000000000003';

function actor(schools: string[], tenantWide = false): RoleScopedRequest {
  return {
    user: { sub: 'administrator', tenant_id: TENANT },
    organizationScope: { tenantWide, organizationIds: schools },
  };
}

async function refusal(action: Promise<unknown>) {
  try {
    await action;
  } catch (error) {
    if (error instanceof HttpException)
      return { status: error.getStatus(), body: error.getResponse() };
    throw error;
  }
  throw new Error('Expected an existence-hiding refusal, received success');
}

const NOT_FOUND = {
  status: 404,
  body: {
    statusCode: 404,
    error: 'Not Found',
    message: 'Consent subject not found',
  },
};

describe('SEC-089 INV-TENANCY-002/013/035/089 ADR-006 consent subject and shared-table kind', () => {
  let db: ReturnType<typeof consentMemory>;
  let controller: GdprController;
  beforeEach(async () => {
    db = consentMemory();
    db.profiles.push(
      { id: A, tenant_id: TENANT, organization_id: 'school-a' },
      { id: B, tenant_id: TENANT, organization_id: 'school-b' },
      { id: FOREIGN, tenant_id: 'other-tenant', organization_id: 'school-a' },
    );
    db.rows.push(
      {
        id: CONSENT_A,
        tenant_id: TENANT,
        setting_category: `user_consent_${A}_marketing`,
        settings: {
          consent_type: 'marketing',
          granted: true,
          version: 1,
          private_canary: 'not-a-consent-field',
        },
      },
      {
        id: CONSENT_B,
        tenant_id: TENANT,
        setting_category: `user_consent_${B}_marketing`,
        settings: { consent_type: 'marketing', granted: true, version: 1 },
      },
      {
        id: SETTINGS,
        tenant_id: TENANT,
        setting_category: 'session_settings',
        settings: {
          version: 1,
          policy_canary: 'never-return-this-policy',
          nested: { ttl: 42 },
        },
      },
    );
    const module = await Test.createTestingModule({
      controllers: [GdprController],
      providers: [
        GdprService,
        GdprConsentsService,
        { provide: GdprDataService, useValue: {} },
        { provide: GdprErasureService, useValue: {} },
        { provide: PrismaService, useValue: db.prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(GdprController);
  });

  it('refuses sibling-school reads exactly like absent and foreign-tenant subjects', async () => {
    const req = actor(['school-b']);
    const missing = await refusal(controller.findConsentsByUser(ABSENT, req));
    expect(missing).toEqual(NOT_FOUND);
    expect(await refusal(controller.findConsentsByUser(A, req))).toEqual(
      missing,
    );
    expect(await refusal(controller.findConsentsByUser(FOREIGN, req))).toEqual(
      missing,
    );
  });

  it.each([A, FOREIGN, ABSENT])(
    'refuses out-of-scope upsert for %s without any stored change',
    async (userId) => {
      const before = JSON.stringify(db.rows);
      expect(
        await refusal(
          controller.createConsent(
            { userId, consentType: 'marketing', granted: false },
            actor(['school-b']),
          ),
        ),
      ).toEqual(NOT_FOUND);
      expect(JSON.stringify(db.rows)).toBe(before);
    },
  );

  it('refuses a non-consent id with unchanged stored JSON and no policy disclosure', async () => {
    const before = JSON.stringify(db.rows);
    const missing = await refusal(
      controller.updateConsent(ABSENT, { granted: false }, actor(['school-a'])),
    );
    expect(missing).toEqual(NOT_FOUND);
    const result = await refusal(
      controller.updateConsent(SETTINGS, { granted: false }, actor([], true)),
    );
    expect(result).toEqual(missing);
    expect(JSON.stringify(result)).not.toContain('never-return-this-policy');
    expect(db.reads).not.toContain(SETTINGS);
    expect(JSON.stringify(db.rows)).toBe(before);
  });

  it('refuses a sibling consent id exactly like an absent id without changing it', async () => {
    const before = JSON.stringify(db.rows);
    const req = actor(['school-a']);
    expect(
      await refusal(
        controller.updateConsent(CONSENT_B, { granted: false }, req),
      ),
    ).toEqual(
      await refusal(controller.updateConsent(ABSENT, { granted: false }, req)),
    );
    expect(JSON.stringify(db.rows)).toBe(before);
  });

  it('reads, creates, upserts and updates own-school consents with consent-only responses', async () => {
    const req = actor(['school-a']);
    expect(await controller.findConsentsByUser(A, req)).toEqual([
      {
        id: CONSENT_A,
        consent_type: 'marketing',
        granted: true,
        granted_at: null,
        legal_basis: 'consent',
        version: 1,
      },
    ]);
    const created = await controller.createConsent(
      { userId: A, consentType: 'analytics', granted: true },
      req,
    );
    expect(created).toEqual({
      id: expect.any(String),
      consent_type: 'analytics',
      granted: true,
      granted_at: expect.any(String),
      legal_basis: 'consent',
      version: 1,
    });
    expect(
      await controller.createConsent(
        { userId: A, consentType: 'analytics', granted: false },
        req,
      ),
    ).toEqual({ ...created, granted: false, granted_at: null, version: 2 });
    expect(
      await controller.updateConsent(CONSENT_A, { granted: false }, req),
    ).toEqual({
      id: CONSENT_A,
      consent_type: 'marketing',
      granted: false,
      granted_at: null,
      legal_basis: 'consent',
      version: 2,
    });
  });

  it('permits explicit multi-school and tenant-wide grants for both schools but not another tenant', async () => {
    for (const req of [actor(['school-a', 'school-b']), actor([], true)]) {
      for (const [userId, consentId] of [
        [A, CONSENT_A],
        [B, CONSENT_B],
      ]) {
        expect(await controller.findConsentsByUser(userId, req)).toHaveLength(
          1,
        );
        expect(
          await controller.createConsent(
            { userId, consentType: 'marketing', granted: true },
            req,
          ),
        ).toHaveProperty('granted', true);
        expect(
          await controller.updateConsent(consentId, { granted: false }, req),
        ).toHaveProperty('granted', false);
      }
      expect(
        await refusal(
          controller.createConsent(
            { userId: FOREIGN, consentType: 'marketing', granted: true },
            req,
          ),
        ),
      ).toEqual(NOT_FOUND);
    }
  });

  it('does not let the subject guard self shortcut create consent for an absent tenant member', async () => {
    const req = actor([], true);
    req.user = { sub: ABSENT, tenant_id: TENANT };
    const before = JSON.stringify(db.rows);
    expect(
      await refusal(
        controller.createConsent(
          { userId: ABSENT, consentType: 'marketing', granted: true },
          req,
        ),
      ),
    ).toEqual(NOT_FOUND);
    expect(JSON.stringify(db.rows)).toBe(before);
  });

  it('requires an actor scope even when the target belongs to the tenant', async () => {
    const req: RoleScopedRequest = {
      user: { sub: 'administrator', tenant_id: TENANT },
    };
    expect((await refusal(controller.findConsentsByUser(A, req))).status).toBe(
      403,
    );
  });

  it('refuses a consent-prefixed row with a non-catalogue purpose', async () => {
    const row = db.rows.find((entry) => entry.id === CONSENT_A);
    if (!row) throw new Error('Missing fixture consent');
    row.setting_category = `user_consent_${A}_session_settings`;
    const before = JSON.stringify(row);
    expect(
      await refusal(
        controller.updateConsent(
          CONSENT_A,
          { granted: false },
          actor(['school-a']),
        ),
      ),
    ).toEqual(NOT_FOUND);
    expect(JSON.stringify(row)).toBe(before);
  });

  it('retains the exact category in both conditional writes if a row changes kind after discovery', async () => {
    for (const action of [
      () =>
        controller.updateConsent(
          CONSENT_A,
          { granted: false },
          actor(['school-a']),
        ),
      () =>
        controller.createConsent(
          { userId: A, consentType: 'marketing', granted: false },
          actor(['school-a']),
        ),
    ]) {
      const row = db.rows.find((entry) => entry.id === CONSENT_A);
      if (!row) throw new Error('Missing fixture consent');
      row.setting_category = `user_consent_${A}_marketing`;
      const before = JSON.stringify(row.settings);
      db.hooks.beforeUpdate = () => {
        row.setting_category = 'session_settings';
      };
      expect((await refusal(action())).status).toBe(409);
      expect(JSON.stringify(row.settings)).toBe(before);
    }
  });

  it.each([
    'session_settings',
    'marketing_extra',
    'analytics_user_consent',
    '',
  ])(
    'rejects non-catalogue consent type %s at DTO validation',
    async (consentType) => {
      const pipe = new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      await expect(
        pipe.transform(
          { userId: A, consentType, granted: true },
          { type: 'body', metatype: CreateConsentDto },
        ),
      ).rejects.toThrow(HttpException);
      expect(db.rows).toHaveLength(3);
    },
  );
  it('answers a lost first-write race with the retry conflict, not a storage error', async () => {
    const insert = db.prisma.tenant_settings.create;
    db.prisma.tenant_settings.create = ({ data }) => {
      // The concurrent winner commits between this request's read and insert.
      void insert({ data });
      return Promise.reject(
        Object.assign(new Error('Unique constraint failed'), { code: 'P2002' }),
      );
    };
    const outcome = await refusal(
      controller.createConsent(
        { userId: A, consentType: 'analytics', granted: true },
        actor(['school-a']),
      ),
    );
    expect(outcome.status).toBe(409);
    expect(
      db.rows.filter(
        (row) => row.setting_category === `user_consent_${A}_analytics`,
      ),
    ).toHaveLength(1);
  });

  it('does not relabel another storage failure on the first write as a conflict', async () => {
    db.prisma.tenant_settings.create = () =>
      Promise.reject(new Error('connection lost'));
    await expect(
      controller.createConsent(
        { userId: A, consentType: 'analytics', granted: true },
        actor(['school-a']),
      ),
    ).rejects.toThrow('connection lost');
  });
});
