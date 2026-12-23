import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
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

// The portal panel reads these names from `error.message` of the envelope.
it.each(['GEMINI_NOT_CONFIGURED', 'GEMINI_UNAVAILABLE'])(
  'sends %s to the caller as the envelope message of a 503',
  (name) => {
    const json = jest.fn();
    const response = {
      status: jest.fn(() => ({ json })),
      setHeader: jest.fn(),
    };
    const request = { url: '/x', path: '/x', method: 'GET', headers: {} };
    new HttpExceptionFilter().catch(
      new ServiceUnavailableException(name),
      new ExecutionContextHost([request, response]),
    );
    expect(response.status).toHaveBeenCalledWith(503);
    expect(json.mock.calls[0][0].error.message).toBe(name);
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
