import {
  fakeCommIntents,
  nextIntent,
} from './comm-mutation-intent.spec-helper';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { CommunicationLocaleService } from './communication-locale.service';
import { CommunicationLocaleController } from './communication-locale.controller';
import {
  CRITICAL_RECOVERY_TEMPLATE_KEYS,
  TEMPLATE_UNAVAILABLE_FALLBACK,
  directionForLanguage,
} from './communication-locale.helper';
import {
  ActivateLanguageDto,
  CreateLocaleTemplateDto,
} from './dto/communication-locale.dto';

/**
 * features/feature-09 FR-005 (BP-COMMS-LOCALIZATION-001,
 * BP-COMMS-LOCALIZATION-AC-001). The service and route are driven with a mocked
 * Prisma client whose transaction runs on the same mock, so the in-transaction
 * activation check and audit row are observable.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '66666666-6666-4666-8666-666666666666';
const USER = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';

type Row = Record<string, unknown>;

function buildHarness() {
  const templates: Row[] = [];
  const activations: Row[] = [];
  const intents = fakeCommIntents();
  const prisma = {
    // Rolls the intent claim back with a failed transaction, as Postgres does.
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => {
      const claimed = intents.rows.length;
      try {
        return await cb(prisma);
      } catch (err) {
        intents.rows.splice(claimed);
        throw err;
      }
    }),
    comm_mutation_intents: intents,
    communication_locale_templates: {
      create: jest.fn(async (args: { data: Row }) => {
        const dup = templates.find(
          (t) =>
            t.tenant_id === args.data.tenant_id &&
            t.language_code === args.data.language_code &&
            t.template_key === args.data.template_key,
        );
        if (dup) throw Object.assign(new Error('unique'), { code: 'P2002' });
        const row = { id: `t-${templates.length + 1}`, ...args.data };
        templates.push(row);
        return row;
      }),
      findMany: jest.fn(
        async (args: {
          where: {
            tenant_id: string;
            language_code: string;
            template_key: { in: string[] };
          };
        }) =>
          templates
            .filter(
              (t) =>
                t.tenant_id === args.where.tenant_id &&
                t.language_code === args.where.language_code &&
                args.where.template_key.in.includes(t.template_key as string),
            )
            .map((t) => ({ template_key: t.template_key })),
      ),
      groupBy: jest.fn(
        async (args: {
          where: {
            tenant_id: string;
            language_code: string;
            template_key: { in: string[] };
          };
        }) =>
          [
            ...new Set(
              templates
                .filter(
                  (t) =>
                    t.tenant_id === args.where.tenant_id &&
                    t.language_code === args.where.language_code &&
                    args.where.template_key.in.includes(
                      t.template_key as string,
                    ),
                )
                .map((t) => t.template_key as string),
            ),
          ].map((template_key) => ({ template_key })),
      ),
      findFirst: jest.fn(
        async (args: {
          where: {
            tenant_id: string;
            language_code: string;
            template_key: string;
          };
        }) =>
          templates.find(
            (t) =>
              t.tenant_id === args.where.tenant_id &&
              t.language_code === args.where.language_code &&
              t.template_key === args.where.template_key,
          ) ?? null,
      ),
    },
    communication_language_activations: {
      findFirst: jest.fn(
        async (args: { where: { tenant_id: string; intent_id: string } }) =>
          activations.find(
            (a) =>
              a.tenant_id === args.where.tenant_id &&
              a.intent_id === args.where.intent_id,
          ) ?? null,
      ),
      create: jest.fn(async (args: { data: Row }) => {
        const row = { id: `a-${activations.length + 1}`, ...args.data };
        activations.push(row);
        return row;
      }),
    },
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new CommunicationLocaleService(
    prisma as never,
    audit as never,
  );
  return { templates, activations, prisma, audit, service };
}

function template(
  overrides: Partial<CreateLocaleTemplateDto> = {},
): CreateLocaleTemplateDto {
  return {
    intent_id: nextIntent(),
    language_code: 'ar',
    template_key: 'otp_verification',
    body_text: 'رمز التحقق الخاص بك هو 123456 من BrightPath',
    ...overrides,
  } as CreateLocaleTemplateDto;
}

async function seedAllReviewed(
  service: CommunicationLocaleService,
  languageCode = 'ar',
) {
  for (const key of CRITICAL_RECOVERY_TEMPLATE_KEYS) {
    await service.recordReviewedTemplate(
      TENANT,
      USER,
      template({ language_code: languageCode, template_key: key }),
    );
  }
}

function activation(language = 'ar', intent = INTENT): ActivateLanguageDto {
  return { intent_id: intent, language_code: language } as ActivateLanguageDto;
}

describe('BP-COMMS-LOCALIZATION-AC-001: an enabled RTL language has reviewed critical and recovery templates', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('refuses to enable a right-to-left language while a critical or recovery template is missing, naming the missing keys', async () => {
    const { activations, audit, service } = buildHarness();
    await service.recordReviewedTemplate(TENANT, USER, template());
    const failure = await service
      .activateLanguage(TENANT, USER, activation('ar'))
      .catch((err: unknown) => err);

    expect(failure).toBeInstanceOf(BadRequestException);
    const body = (failure as BadRequestException).getResponse() as {
      code: string;
      missing_template_keys: string[];
    };
    expect(body.code).toBe('LOCALE_RECOVERY_CONTENT_INCOMPLETE');
    expect(body.missing_template_keys).toEqual(
      CRITICAL_RECOVERY_TEMPLATE_KEYS.filter((k) => k !== 'otp_verification'),
    );
    expect(activations).toHaveLength(0);
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('enables the language once every reviewed critical and recovery template exists, with the audit row written in the same transaction', async () => {
    const { activations, audit, service } = buildHarness();
    await seedAllReviewed(service, 'ar');
    const result = await service.activateLanguage(
      TENANT,
      USER,
      activation('ar'),
    );

    expect(result).toMatchObject({
      language_code: 'ar',
      direction: 'rtl',
      replayed: false,
    });
    expect(activations).toHaveLength(1);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        userId: USER,
        resourceType: 'CommunicationLanguageActivation',
        changes: { language_code: 'ar', direction: 'rtl' },
      }),
      expect.objectContaining({ tx: expect.any(Object) }),
    );
  });

  it('renders mixed Arabic and Latin text in an RTL language with each Latin run isolated', async () => {
    const { service } = buildHarness();
    await service.recordReviewedTemplate(
      TENANT,
      USER,
      template({
        language_code: 'ar',
        template_key: 'account_locked',
        body_text: 'حسابك مغلق. اتصل بـ support@brightpath.app أو SMS 123',
      }),
    );
    const rendered = await service.renderTemplate(
      TENANT,
      'ar',
      'account_locked',
    );

    expect(rendered).toMatchObject({
      status: 'reviewed',
      direction: 'rtl',
      fallback: null,
    });
    expect(rendered.body).toContain('\u2066support@brightpath.app\u2069');
    expect(rendered.body).toContain('\u2066SMS 123\u2069');
  });

  it('answers missing text with the approved honest fallback and never a guessed translation', async () => {
    const { service } = buildHarness();
    const rendered = await service.renderTemplate(
      TENANT,
      'ar',
      'password_recovery',
    );

    expect(rendered).toEqual({
      status: 'fallback',
      language_code: 'ar',
      direction: 'rtl',
      body: null,
      fallback: { ...TEMPLATE_UNAVAILABLE_FALLBACK },
    });
  });

  it('does not treat a template reviewed for another school tenant as present', async () => {
    const { prisma, service } = buildHarness();
    await seedAllReviewed(service, 'ar');
    const outcome = await service
      .activateLanguage(
        OTHER_TENANT,
        USER,
        activation('ar', '77777777-7777-4777-8777-777777777777'),
      )
      .catch((err: unknown) => err);

    expect(outcome).toBeInstanceOf(BadRequestException);
    for (const call of prisma.communication_locale_templates.findMany.mock
      .calls) {
      expect(call[0].where.tenant_id).toBe(OTHER_TENANT);
    }
  });

  it('replays a committed activation by intent_id and refuses reuse of that intent for another language', async () => {
    const { activations, service } = buildHarness();
    await seedAllReviewed(service, 'ar');
    await service.activateLanguage(TENANT, USER, activation('ar'));
    const replay = await service.activateLanguage(
      TENANT,
      USER,
      activation('ar'),
    );

    expect(replay).toMatchObject({ replayed: true, language_code: 'ar' });
    expect(activations).toHaveLength(1);
    await expect(
      service.activateLanguage(TENANT, USER, activation('fa')),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a second reviewed text for the same language and key with a conflict, not a silent overwrite', async () => {
    const { templates, service } = buildHarness();
    await service.recordReviewedTemplate(TENANT, USER, template());
    await expect(
      service.recordReviewedTemplate(
        TENANT,
        USER,
        template({ body_text: 'بديل' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(templates).toHaveLength(1);
    expect(templates[0].body_text).toBe(template().body_text);
  });

  it('keeps left-to-right languages unchanged: no isolation marks and an ltr direction', async () => {
    const { service } = buildHarness();
    await service.recordReviewedTemplate(
      TENANT,
      USER,
      template({
        language_code: 'en',
        template_key: 'emergency_notice',
        body_text: 'School closed. Call 123.',
      }),
    );
    const rendered = await service.renderTemplate(
      TENANT,
      'en',
      'emergency_notice',
    );
    expect(directionForLanguage('en')).toBe('ltr');
    expect(rendered).toMatchObject({
      direction: 'ltr',
      body: 'School closed. Call 123.',
    });
  });

  it('routes the template and activation writes through the controller with tenant and actor from the verified session', async () => {
    const { service } = buildHarness();
    const recordSpy = jest.spyOn(service, 'recordReviewedTemplate');
    const activateSpy = jest.spyOn(service, 'activateLanguage');
    const controller = new CommunicationLocaleController(service);
    const req = { user: { sub: USER, tenant_id: TENANT } } as never;

    const dto = template();
    await controller.recordTemplate(req, dto);
    expect(recordSpy).toHaveBeenCalledWith(TENANT, USER, dto);

    await expect(
      controller.activateLanguage(req, activation('ar')),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(activateSpy).toHaveBeenCalledWith(TENANT, USER, activation('ar'));
  });
});

describe('feature-09 localisation row proofs', () => {
  it('BP-COMMS-LOCALIZATION-001 FR-005: activation needs every reviewed critical and recovery template, each one missing alone refuses it, and missing text is the honest fallback', async () => {
    for (const absent of CRITICAL_RECOVERY_TEMPLATE_KEYS) {
      const { activations, service } = buildHarness();
      for (const key of CRITICAL_RECOVERY_TEMPLATE_KEYS) {
        if (key === absent) continue;
        await service.recordReviewedTemplate(
          TENANT,
          USER,
          template({ template_key: key }),
        );
      }
      const failure = await service
        .activateLanguage(TENANT, USER, activation('ar'))
        .catch((err: unknown) => err);
      expect(failure).toBeInstanceOf(BadRequestException);
      expect(
        (
          (failure as BadRequestException).getResponse() as {
            missing_template_keys: string[];
          }
        ).missing_template_keys,
      ).toEqual([absent]);
      expect(activations).toHaveLength(0);

      // Contrast: supplying that single reviewed text lets the same activation commit.
      await service.recordReviewedTemplate(
        TENANT,
        USER,
        template({ template_key: absent }),
      );
      await expect(
        service.activateLanguage(TENANT, USER, activation('ar')),
      ).resolves.toMatchObject({ direction: 'rtl', replayed: false });
      expect(activations).toHaveLength(1);
    }

    // Missing text is never filled from another language: an English text for the same
    // key does not stand in for the absent Arabic one.
    const { service } = buildHarness();
    await service.recordReviewedTemplate(
      TENANT,
      USER,
      template({
        language_code: 'en',
        template_key: 'password_recovery',
        body_text: 'Reset your password',
      }),
    );
    const fallback = await service.renderTemplate(
      TENANT,
      'ar',
      'password_recovery',
    );
    expect(fallback).toMatchObject({
      status: 'fallback',
      body: null,
      fallback: { code: 'TEMPLATE_NOT_AVAILABLE_IN_LANGUAGE' },
    });
    expect(JSON.stringify(fallback)).not.toContain('Reset your password');
  });

  it('BP-COMMS-LOCALIZATION-AC-001 FR-005: an enabled RTL language renders every critical and recovery template with isolated Latin runs and answers a missing template with the fallback', async () => {
    const { service } = buildHarness();
    for (const key of CRITICAL_RECOVERY_TEMPLATE_KEYS) {
      await service.recordReviewedTemplate(
        TENANT,
        USER,
        template({
          template_key: key,
          body_text: `تنبيه ${key}: راسل help@school.example أو اتصل 112`,
        }),
      );
    }
    await service.activateLanguage(TENANT, USER, activation('ar'));

    for (const key of CRITICAL_RECOVERY_TEMPLATE_KEYS) {
      const rendered = await service.renderTemplate(TENANT, 'ar', key);
      expect(rendered).toMatchObject({
        status: 'reviewed',
        direction: 'rtl',
        fallback: null,
      });
      // Each Latin or digit run is wrapped in an isolate so its own order survives.
      expect(rendered.body).toContain('⁦help@school.example⁩');
      expect(rendered.body).toContain('⁦112⁩');
      expect(rendered.body).toContain(`⁦${key}`);
      expect(rendered.body!.startsWith('تنبيه')).toBe(true);
    }

    // One template outside the reviewed set is missing: honest fallback, no guess.
    const missing = await service.renderTemplate(TENANT, 'ar', 'fee_reminder');
    expect(missing).toEqual({
      status: 'fallback',
      language_code: 'ar',
      direction: 'rtl',
      body: null,
      fallback: { ...TEMPLATE_UNAVAILABLE_FALLBACK },
    });
    // The same key in a left-to-right language is untouched by isolation marks.
    await service.recordReviewedTemplate(
      TENANT,
      USER,
      template({
        language_code: 'en',
        template_key: 'account_locked',
        body_text: 'Account locked. Call 112',
      }),
    );
    const english = await service.renderTemplate(
      TENANT,
      'en',
      'account_locked',
    );
    expect(english.body).toBe('Account locked. Call 112');
  });
});
