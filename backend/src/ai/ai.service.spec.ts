import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  HttpStatus,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AiService } from './ai.service';
import { PrismaService } from '../prisma/prisma.service';
import { HOMEWORK_RESPONSE_SCHEMA } from './ai-homework.helper';
import { expectNoPrismaCall } from '../academic/prisma-untouched.spec-helper';

// Mock the Anthropic SDK so no real network call is made.
const mockCreate = jest.fn();
jest.mock('@anthropic-ai/sdk', () => {
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      messages: { create: mockCreate },
    })),
  };
});

describe('AiService', () => {
  let service: AiService;
  const tenantId = 'tenant-1';
  const ORIGINAL_KEY = process.env.ANTHROPIC_API_KEY;

  afterAll(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = ORIGINAL_KEY;
  });

  const mockPrisma = {
    tenant_settings: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    // The daily meter's window boundary is the TENANT-LOCAL calendar day
    // (tenantAiDayKey -> resolveTenantLocalDate), which reads the tenant's
    // configured IANA zone. INV-TIME-001: the util must fail loudly rather than
    // silently fall back to a UTC day, so the mock has to carry a real zone.
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    // updateSettings merges the settings JSONB atomically via a single
    // `$executeRaw` `||` UPDATE (no whole-column read-modify-write). The daily
    // AI meter uses the same raw channel: assertAllowed RESERVES a unit with a
    // guarded UPDATE (rows affected = the verdict) before the provider call,
    // and recordInvocation only tallies the feature afterwards.
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest
      .fn()
      .mockResolvedValue([
        { entitled: true, limit_value: null, reserved: true },
      ]),
    $transaction: jest.fn((operation: (tx: unknown) => unknown) =>
      operation(mockPrisma),
    ),
    // Legacy counter home — the insert violated a live FK on every call, so the
    // cap never fired. Kept mocked so a regression back to it is visible.
    resource_usage_logs: {
      count: jest.fn(),
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AiService, { provide: PrismaService, useValue: mockPrisma }],
    }).compile();
    service = module.get<AiService>(AiService);
    jest.clearAllMocks();
    // Default: the meter grants the reservation (1 row affected) — the happy
    // path proceeds. jest.clearAllMocks() clears calls, not implementations,
    // so this must be re-stated for every test that overrides it.
    mockPrisma.$executeRaw.mockResolvedValue(1);
    mockPrisma.$queryRaw.mockResolvedValue([
      { entitled: true, limit_value: null, reserved: true },
    ]);
    mockPrisma.resource_usage_logs.count.mockResolvedValue(0);
    mockPrisma.resource_usage_logs.create.mockResolvedValue({ id: 'u1' });
  });

  // getSettings
  it('getSettings returns null when no settings exist', async () => {
    mockPrisma.tenant_settings.findFirst.mockResolvedValue(null);
    const result = await service.getSettings(tenantId);
    expect(result).toBeNull();
  });

  it('getSettings returns parsed settings scoped to tenant', async () => {
    mockPrisma.tenant_settings.findFirst.mockResolvedValue({
      id: 's1',
      settings: { templates_enabled: false, daily_limit: 50 },
      created_at: new Date(),
      updated_at: new Date(),
    });
    const result = await service.getSettings(tenantId);
    expect(result).toBeDefined();
    expect(result!.templates_enabled).toBe(false);
    expect(result!.daily_limit).toBe(50);
    expect(result!.tenant_id).toBe(tenantId);
    expect(mockPrisma.tenant_settings.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: tenantId,
          setting_category: 'ai_settings',
        }),
      }),
    );
  });

  it('getSettings applies defaults for missing fields', async () => {
    mockPrisma.tenant_settings.findFirst.mockResolvedValue({
      id: 's1',
      settings: {},
      created_at: null,
      updated_at: null,
    });
    const result = await service.getSettings(tenantId);
    expect(result!.templates_enabled).toBe(true);
    expect(result!.daily_limit).toBe(100);
    expect(result!.translation_enabled).toBe(true);
  });

  // INV-TENANCY-001: Prisma drops `tenant_id: undefined` from a filter, so
  // without a tenant the read would return another tenant's settings row.
  const foreignSettings = {
    id: 'foreign',
    settings: {},
    created_at: null,
    updated_at: null,
  };
  const noTenant = {
    name: 'ForbiddenException',
    message: 'Tenant context required',
  };

  it('getSettings — branch edge cases', async () => {
    mockPrisma.tenant_settings.findFirst.mockResolvedValue(foreignSettings);

    await expect(
      Reflect.apply(service.getSettings, service, []),
    ).rejects.toMatchObject(noTenant);
    expectNoPrismaCall(mockPrisma);
  });

  it.each<['ensureSettings' | 'updateSettings', unknown[]]>([
    ['ensureSettings', [undefined]],
    ['updateSettings', [undefined, { daily_limit: 9 }]],
  ])('%s with no tenant id refuses before any query', async (method, args) => {
    mockPrisma.tenant_settings.findFirst.mockResolvedValue(foreignSettings);

    await expect(
      Reflect.apply(service[method], service, args),
    ).rejects.toMatchObject(noTenant);
    expectNoPrismaCall(mockPrisma);
  });

  // ensureSettings
  it('ensureSettings returns existing settings when found', async () => {
    const existing = {
      id: 's1',
      settings: { templates_enabled: true, daily_limit: 100 },
      created_at: new Date(),
      updated_at: new Date(),
    };
    mockPrisma.tenant_settings.findFirst.mockResolvedValue(existing);
    const result = await service.ensureSettings(tenantId);
    expect(result).toBeDefined();
    expect(mockPrisma.tenant_settings.create).not.toHaveBeenCalled();
  });

  it('ensureSettings creates default settings when none exist', async () => {
    mockPrisma.tenant_settings.findFirst.mockResolvedValue(null);
    mockPrisma.tenant_settings.create.mockResolvedValue({
      id: 'new-1',
      created_at: new Date(),
      updated_at: new Date(),
    });
    const result = await service.ensureSettings(tenantId);
    expect(result.templates_enabled).toBe(true);
    expect(result.daily_limit).toBe(100);
    expect(mockPrisma.tenant_settings.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: tenantId,
          setting_category: 'ai_settings',
        }),
      }),
    );
  });

  // updateSettings
  it('updateSettings throws NotFoundException when settings do not exist', async () => {
    mockPrisma.tenant_settings.findFirst.mockResolvedValue(null);
    await expect(
      service.updateSettings(tenantId, { daily_limit: 200 } as any),
    ).rejects.toThrow(NotFoundException);
  });

  it('updateSettings merges the patch atomically (single ||-merge UPDATE, no read-modify-write)', async () => {
    mockPrisma.tenant_settings.findFirst.mockResolvedValue({ id: 's1' });
    await service.updateSettings(tenantId, { daily_limit: 200 } as any);

    // One atomic $executeRaw statement — never a whole-column read-modify-write
    // via tenant_settings.update (which is what clobbered concurrent PATCHes).
    expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(mockPrisma.tenant_settings.update).not.toHaveBeenCalled();

    const sql = mockPrisma.$executeRaw.mock.calls[0][0] as {
      values: unknown[];
      sql: string;
    };
    // Top-level jsonb concat merge against the CURRENT column value.
    expect(sql.sql).toContain("COALESCE(settings, '{}'::jsonb) ||");
    expect(sql.sql).toContain('::jsonb');
    // Only the patch keys are sent (bound), plus the row id — nothing else.
    expect(sql.values).toContain(JSON.stringify({ daily_limit: 200 }));
    expect(sql.values).toContain('s1');
  });

  it('updateSettings does not clobber concurrent partial PATCHes (only the patched key is sent)', async () => {
    mockPrisma.tenant_settings.findFirst.mockResolvedValue({ id: 's1' });

    // Two concurrent PATCHes flipping DIFFERENT toggles. Because each is a
    // ||-merge against the live column (not a full-blob overwrite of a value
    // read moments earlier), neither reverts the other.
    await Promise.all([
      service.updateSettings(tenantId, { translation_enabled: false } as any),
      service.updateSettings(tenantId, { templates_enabled: false } as any),
    ]);

    expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(2);
    expect(mockPrisma.tenant_settings.update).not.toHaveBeenCalled();

    const sentPatches = mockPrisma.$executeRaw.mock.calls.map(
      (c) => (c[0] as { values: unknown[] }).values[0],
    );
    // Each statement carries ONLY its own patched key — no stale sibling keys
    // that could overwrite the other writer's change.
    expect(sentPatches).toContain(
      JSON.stringify({ translation_enabled: false }),
    );
    expect(sentPatches).toContain(JSON.stringify({ templates_enabled: false }));
  });

  // ── AI invocations: fail-closed when ANTHROPIC_API_KEY is absent ──
  describe('AI invocations without ANTHROPIC_API_KEY (fail-closed)', () => {
    beforeEach(() => {
      delete process.env.ANTHROPIC_API_KEY;
      mockCreate.mockReset();
      // No persisted settings → feature toggles default to enabled.
      mockPrisma.tenant_settings.findFirst.mockResolvedValue(null);
    });

    it('suggestMessage throws 503 AI_NOT_CONFIGURED (no canned template)', async () => {
      await expect(
        service.suggestMessage(
          tenantId,
          'school event',
          'parent',
          'announcement',
        ),
      ).rejects.toThrow(ServiceUnavailableException);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('generateHomework throws 503 AI_NOT_CONFIGURED (no fabricated questions)', async () => {
      await expect(
        service.generateHomework(tenantId, {
          subject: 'Math',
          topic: 'Algebra',
          gradeLevel: 'Grade 8',
          difficulty: 'medium',
        }),
      ).rejects.toThrow(ServiceUnavailableException);
    });

    it('translate throws 503 AI_NOT_CONFIGURED (never echoes untranslated text)', async () => {
      await expect(
        service.translate(tenantId, 'Hello', 'en', 'sw'),
      ).rejects.toThrow(ServiceUnavailableException);
    });
  });

  // ── Per-tenant feature toggles are enforced server-side ──
  describe('AI feature toggle enforcement', () => {
    beforeEach(() => {
      process.env.ANTHROPIC_API_KEY = 'sk-test-key';
      mockCreate.mockReset();
      mockCreate.mockResolvedValue({
        content: [{ type: 'text', text: 'ok' }],
      });
    });

    it('suggestMessage throws 403 AI_FEATURE_DISABLED when the toggle is off', async () => {
      mockPrisma.tenant_settings.findFirst.mockResolvedValue({
        id: 's1',
        settings: { message_suggestions_enabled: false },
        created_at: null,
        updated_at: null,
      });
      await expect(
        service.suggestMessage(tenantId, 'event', 'parent', 'announcement'),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('generateHomework throws 403 when homework_generation_enabled is false', async () => {
      mockPrisma.tenant_settings.findFirst.mockResolvedValue({
        id: 's1',
        settings: { homework_generation_enabled: false },
        created_at: null,
        updated_at: null,
      });
      await expect(
        service.generateHomework(tenantId, {
          subject: 'Math',
          topic: 'Algebra',
          gradeLevel: 'Grade 8',
          difficulty: 'medium',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('translate throws 403 when translation_enabled is false', async () => {
      mockPrisma.tenant_settings.findFirst.mockResolvedValue({
        id: 's1',
        settings: { translation_enabled: false },
        created_at: null,
        updated_at: null,
      });
      await expect(
        service.translate(tenantId, 'Hello', 'en', 'sw'),
      ).rejects.toThrow(ForbiddenException);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('proceeds when the toggle is enabled', async () => {
      mockPrisma.tenant_settings.findFirst.mockResolvedValue({
        id: 's1',
        settings: { translation_enabled: true },
        created_at: null,
        updated_at: null,
      });
      await service.translate(tenantId, 'Hello', 'en', 'sw');
      expect(mockCreate).toHaveBeenCalled();
    });

    it('denies an active plan with no authoritative AI grant before provider spend', async () => {
      mockPrisma.tenant_settings.findFirst.mockResolvedValue(null);
      mockPrisma.$queryRaw.mockResolvedValue([
        { entitled: false, limit_value: null, reserved: false },
      ]);

      await expect(
        service.suggestMessage(tenantId, 'event', 'parent', 'announcement'),
      ).rejects.toMatchObject({
        response: { code: 'AI_PLAN_NOT_ENTITLED' },
      });
      expect(mockCreate).not.toHaveBeenCalled();
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('denies an exhausted canonical plan quota before provider spend', async () => {
      mockPrisma.tenant_settings.findFirst.mockResolvedValue(null);
      mockPrisma.$queryRaw.mockResolvedValue([
        { entitled: true, limit_value: 25, reserved: false },
      ]);

      await expect(
        service.generateHomework(tenantId, {
          subject: 'Math',
          topic: 'Algebra',
          gradeLevel: 'Grade 8',
          difficulty: 'medium',
        }),
      ).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
        response: { code: 'AI_PLAN_QUOTA_REACHED' },
      });
      expect(mockCreate).not.toHaveBeenCalled();
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    // CONTRACT CHANGE (was: "skips the toggle check when tenantId is empty").
    // The old test asserted the BUG: an empty tenant short-circuited
    // assertAllowed, so a principal with no profiles.tenant_id bypassed BOTH
    // the feature toggle and the daily spend cap and could bill unlimited paid
    // Anthropic calls to the platform. An unresolvable authorization/metering
    // input must DENY, not grant.
    it.each([
      ['suggestMessage', () => service.suggestMessage('', 'e', 'parent', 'a')],
      [
        'generateHomework',
        () =>
          service.generateHomework('', {
            subject: 'Math',
            topic: 'Algebra',
            gradeLevel: 'Grade 8',
            difficulty: 'medium',
          }),
      ],
      ['translate', () => service.translate('', 'Hello', 'en', 'sw')],
    ])(
      '%s DENIES (403 AI_TENANT_UNRESOLVED) when the caller has no tenant — no paid call, no unmetered spend',
      async (_name, call) => {
        await expect(call()).rejects.toThrow(ForbiddenException);
        await expect(call()).rejects.toMatchObject({
          response: { code: 'AI_TENANT_UNRESOLVED' },
        });
        // The paid provider call must never have been made...
        expect(mockCreate).not.toHaveBeenCalled();
        // ...and nothing was billed to a phantom tenant.
        expect(mockPrisma.resource_usage_logs.create).not.toHaveBeenCalled();
        expect(mockPrisma.resource_usage_logs.count).not.toHaveBeenCalled();
        expect(mockPrisma.tenant_settings.findFirst).not.toHaveBeenCalled();
      },
    );

    it('DENIES a whitespace-only tenant (blank string is not a tenant)', async () => {
      await expect(
        service.translate('   ', 'Hello', 'en', 'sw'),
      ).rejects.toMatchObject({
        response: { code: 'AI_TENANT_UNRESOLVED' },
      });
      expect(mockCreate).not.toHaveBeenCalled();
    });
  });

  // ── Per-tenant daily_limit is enforced server-side ──
  describe('AI daily_limit enforcement', () => {
    beforeEach(() => {
      process.env.ANTHROPIC_API_KEY = 'sk-test-key';
      mockCreate.mockReset();
      mockCreate.mockResolvedValue({ content: [{ type: 'text', text: 'ok' }] });
    });

    it('throws 429 AI_DAILY_LIMIT_REACHED once today’s usage hits daily_limit', async () => {
      mockPrisma.tenant_settings.findFirst.mockResolvedValue({
        id: 's1',
        settings: { daily_limit: 50 },
        created_at: null,
        updated_at: null,
      });
      // The meter refuses: the guarded UPDATE matches no row (tenant is at the
      // cap) and the seed INSERT conflicts with the existing row.
      mockPrisma.$executeRaw.mockResolvedValue(0);
      await expect(
        service.translate(tenantId, 'Hello', 'en', 'sw'),
      ).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
        response: { code: 'AI_DAILY_LIMIT_REACHED' },
      });
      // No paid provider call was made after the refusal.
      expect(mockCreate).not.toHaveBeenCalled();
      // …and the reservation was scoped to this tenant.
      const reserve = mockPrisma.$executeRaw.mock.calls[0][0] as {
        strings: string[];
        values: unknown[];
      };
      expect(reserve.strings.join(' ')).toContain('UPDATE tenant_settings');
      expect(reserve.values).toContain(tenantId);
    });

    it('proceeds and records the invocation when under the daily limit', async () => {
      mockPrisma.tenant_settings.findFirst.mockResolvedValue({
        id: 's1',
        settings: { daily_limit: 100 },
        created_at: null,
        updated_at: null,
      });
      await service.translate(tenantId, 'Hello', 'en', 'sw');
      expect(mockCreate).toHaveBeenCalled();
      // The unit is reserved BEFORE the provider call and the feature tallied
      // after it — both tenant-scoped, neither via resource_usage_logs (whose
      // FK rejected every one of these writes).
      const statements = mockPrisma.$executeRaw.mock.calls.map((c) =>
        (c[0] as { strings: string[] }).strings.join(' ').replace(/\s+/g, ' '),
      );
      expect(statements.length).toBeGreaterThanOrEqual(2);
      expect(statements[0]).toContain("'count'");
      expect(statements[statements.length - 1]).toContain("'features'");
      expect(mockPrisma.resource_usage_logs.create).not.toHaveBeenCalled();
    });

    it('fails CLOSED (503) when the usage meter is unavailable — an outage must not lift the cap', async () => {
      mockPrisma.tenant_settings.findFirst.mockResolvedValue({
        id: 's1',
        settings: { daily_limit: 10 },
        created_at: null,
        updated_at: null,
      });
      mockPrisma.$executeRaw.mockRejectedValue(
        new Error('relation does not exist'),
      );
      await expect(
        service.translate(tenantId, 'Hello', 'en', 'sw'),
      ).rejects.toMatchObject({
        status: HttpStatus.SERVICE_UNAVAILABLE,
        response: { code: 'AI_USAGE_METER_UNAVAILABLE' },
      });
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('treats daily_limit <= 0 as uncapped (never reserves)', async () => {
      mockPrisma.tenant_settings.findFirst.mockResolvedValue({
        id: 's1',
        settings: { daily_limit: 0 },
        created_at: null,
        updated_at: null,
      });
      await service.translate(tenantId, 'Hello', 'en', 'sw');
      const reservations = mockPrisma.$executeRaw.mock.calls.filter((c) =>
        (c[0] as { strings: string[] }).strings.join(' ').includes("'count'"),
      );
      expect(reservations).toHaveLength(0);
      expect(mockPrisma.resource_usage_logs.count).not.toHaveBeenCalled();
      expect(mockCreate).toHaveBeenCalled();
    });

    it('a usage-record write failure never fails the served response', async () => {
      mockPrisma.tenant_settings.findFirst.mockResolvedValue({
        id: 's1',
        settings: { daily_limit: 100 },
        created_at: null,
        updated_at: null,
      });
      // Reservation succeeds; only the post-response feature tally fails.
      mockPrisma.$executeRaw
        .mockResolvedValueOnce(1)
        .mockRejectedValueOnce(new Error('write failed'));
      const result = await service.translate(tenantId, 'Hello', 'en', 'sw');
      expect(result.translatedText).toBe('ok');
    });
  });

  // ── AI invocations: real Claude calls when configured ──
  describe('AI invocations with ANTHROPIC_API_KEY', () => {
    beforeEach(() => {
      process.env.ANTHROPIC_API_KEY = 'sk-test-key';
      mockCreate.mockReset();
      // No persisted settings → feature toggles default to enabled.
      mockPrisma.tenant_settings.findFirst.mockResolvedValue(null);
    });

    it('suggestMessage returns the model text (no confidence literal)', async () => {
      mockCreate.mockResolvedValue({
        content: [{ type: 'text', text: 'Dear Parents, the event is on...' }],
      });
      const result = await service.suggestMessage(
        tenantId,
        'school event',
        'parent',
        'announcement',
      );
      expect(result).toEqual({ text: 'Dear Parents, the event is on...' });
      expect(result).not.toHaveProperty('confidence');
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'claude-haiku-4-5' }),
        { signal: expect.any(AbortSignal) },
      );
    });

    it('generateHomework parses the model JSON', async () => {
      mockCreate.mockResolvedValue({
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              title: 'Algebra HW',
              instructions: 'Solve all.',
              questions: [
                { question: 'q1', type: 'short_answer', points: 10 },
                { question: 'q2', type: 'short_answer', points: 10 },
              ],
              totalPoints: 20,
            }),
          },
        ],
      });
      const result = await service.generateHomework(tenantId, {
        subject: 'Math',
        topic: 'Algebra',
        gradeLevel: 'Grade 8',
        difficulty: 'medium',
        questionCount: 2,
      });
      expect(result.title).toBe('Algebra HW');
      expect(result.questions).toHaveLength(2);
      expect(result.totalPoints).toBe(20);
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          output_config: {
            format: { type: 'json_schema', schema: HOMEWORK_RESPONSE_SCHEMA },
          },
        }),
        { signal: expect.any(AbortSignal) },
      );
    });

    it('generateHomework throws 503 on unparseable model output', async () => {
      mockCreate.mockResolvedValue({
        content: [{ type: 'text', text: 'not json at all' }],
      });
      await expect(
        service.generateHomework(tenantId, {
          subject: 'Math',
          topic: 'Algebra',
          gradeLevel: 'Grade 8',
          difficulty: 'medium',
        }),
      ).rejects.toThrow(ServiceUnavailableException);
    });

    it('generateHomework throws 503 when the model refuses (stop_reason: refusal)', async () => {
      mockCreate.mockResolvedValue({
        stop_reason: 'refusal',
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              title: 'x',
              instructions: 'y',
              questions: [],
              totalPoints: 0,
            }),
          },
        ],
      });
      await expect(
        service.generateHomework(tenantId, {
          subject: 'Math',
          topic: 'Algebra',
          gradeLevel: 'Grade 8',
          difficulty: 'medium',
        }),
      ).rejects.toThrow(ServiceUnavailableException);
    });

    it('generateHomework throws 503 when output is cut off (stop_reason: max_tokens)', async () => {
      mockCreate.mockResolvedValue({
        stop_reason: 'max_tokens',
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              title: 'x',
              instructions: 'y',
              questions: [],
              totalPoints: 0,
            }),
          },
        ],
      });
      await expect(
        service.generateHomework(tenantId, {
          subject: 'Math',
          topic: 'Algebra',
          gradeLevel: 'Grade 8',
          difficulty: 'medium',
        }),
      ).rejects.toThrow(ServiceUnavailableException);
    });

    it('translate returns the real translated text (not the input)', async () => {
      mockCreate.mockResolvedValue({
        content: [{ type: 'text', text: 'Habari' }],
      });
      const result = await service.translate(tenantId, 'Hello', 'en', 'sw');
      expect(result).toEqual({
        translatedText: 'Habari',
        from: 'en',
        to: 'sw',
      });
    });
  });

  // ── invoke() catch arm: provider failure → clean 503 AI_UNAVAILABLE ──
  describe('AI invocations: provider error mapping (key present)', () => {
    beforeEach(() => {
      process.env.ANTHROPIC_API_KEY = 'sk-test-key';
      mockCreate.mockReset();
      // No persisted settings → feature toggles default to enabled.
      mockPrisma.tenant_settings.findFirst.mockResolvedValue(null);
    });

    it('maps a provider rate-limit/network Error to 503 AI_UNAVAILABLE (never a 500)', async () => {
      mockCreate.mockRejectedValue(new Error('429 rate_limit_error'));
      await expect(
        service.suggestMessage(
          tenantId,
          'school event',
          'parent',
          'announcement',
        ),
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'AI_UNAVAILABLE' }),
      });
    });

    it('maps a non-Error provider rejection to 503 AI_UNAVAILABLE', async () => {
      mockCreate.mockRejectedValue('socket hang up');
      await expect(
        service.translate(tenantId, 'Hello', 'en', 'fr'),
      ).rejects.toThrow(ServiceUnavailableException);
    });

    it('generateHomework maps a provider failure to 503 AI_UNAVAILABLE', async () => {
      mockCreate.mockRejectedValue(new Error('credit balance too low'));
      await expect(
        service.generateHomework(tenantId, {
          subject: 'Math',
          topic: 'Algebra',
          gradeLevel: 'Grade 8',
          difficulty: 'medium',
        }),
      ).rejects.toThrow(ServiceUnavailableException);
    });

    it('suggestMessage rewrites non-parent recipientType verbatim (audience arm)', async () => {
      mockCreate.mockResolvedValue({
        content: [{ type: 'text', text: 'Dear Staff...' }],
      });
      await service.suggestMessage(tenantId, 'staff meeting', 'staff', 'memo');
      const sentPrompt = (mockCreate.mock.calls[0][0] as any).messages[0]
        .content as string;
      expect(sentPrompt).toContain('addressed to staff');
    });

    it('generateHomework applies title/instructions/totalPoints fallbacks on a minimal payload', async () => {
      mockCreate.mockResolvedValue({
        content: [
          {
            type: 'text',
            // No title/instructions/totalPoints; questions not an array.
            text: JSON.stringify({ questions: 'not-an-array' }),
          },
        ],
      });
      const result = await service.generateHomework(tenantId, {
        subject: 'Science',
        topic: 'Cells',
        gradeLevel: 'Grade 7',
        difficulty: 'easy',
      });
      // questions falls back to [] (non-array), totalPoints to length*10 = 0,
      // title/instructions to the derived defaults.
      expect(result.questions).toEqual([]);
      expect(result.totalPoints).toBe(0);
      expect(result.title).toBe('Science - Cells');
      expect(result.instructions).toContain('Cells');
    });
  });
});
