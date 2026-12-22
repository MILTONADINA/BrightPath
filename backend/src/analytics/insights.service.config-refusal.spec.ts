import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { InsightsService } from './insights.service';
import { InsightsGeminiService } from './insights-gemini.service';

it.each([undefined, '', '   '])(
  'refuses absent Gemini configuration %p before cache, rate limit or fallback',
  async (missing) => {
    let configured: string | undefined = 'test-key';
    const gemini = {
      gatherTenantData: jest.fn(async () => ({})),
      callGemini: jest.fn(async () => []),
      buildFallbackFromData: jest.fn(() => []),
    };
    const module = await Test.createTestingModule({
      providers: [
        InsightsService,
        { provide: PrismaService, useValue: {} },
        { provide: ConfigService, useValue: { get: () => configured } },
        { provide: InsightsGeminiService, useValue: gemini },
      ],
    }).compile();
    const service = module.get(InsightsService);
    const fallback = jest.spyOn(service, 'getFallbackInsights');
    await service.getInsights('warm');
    for (let i = 0; i < 10; i++) {
      service.clearCache('limited');
      await service.getInsights('limited');
    }
    configured = missing;
    gemini.gatherTenantData.mockClear();
    gemini.callGemini.mockClear();
    for (const tenant of ['cold', 'warm', 'limited']) {
      await expect(service.getInsights(tenant)).rejects.toThrow(
        'GEMINI_NOT_CONFIGURED',
      );
    }
    expect(gemini.gatherTenantData).not.toHaveBeenCalled();
    expect(gemini.callGemini).not.toHaveBeenCalled();
    expect(fallback).not.toHaveBeenCalled();
    await module.close();
  },
);

it('passes through an adapter configuration refusal rather than returning rule-based data', async () => {
  const refusal = new ServiceUnavailableException('GEMINI_NOT_CONFIGURED');
  const module = await Test.createTestingModule({
    providers: [
      InsightsService,
      { provide: PrismaService, useValue: {} },
      { provide: ConfigService, useValue: { get: () => 'test-key' } },
      {
        provide: InsightsGeminiService,
        useValue: {
          gatherTenantData: async () => ({}),
          callGemini: async () => {
            throw refusal;
          },
        },
      },
    ],
  }).compile();
  const service = module.get(InsightsService);
  const fallback = jest.spyOn(service, 'getFallbackInsights');
  await expect(service.getInsights('tenant')).rejects.toBe(refusal);
  expect(fallback).not.toHaveBeenCalled();
  await module.close();
});
