import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { InsightsGeminiService } from './insights-gemini.service';

jest.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn(() => ({
    getGenerativeModel: () => ({
      generateContent: jest.fn(async () => ({
        response: { text: () => '{"insights":[]}' },
      })),
    }),
  })),
}));

describe('F-007 Gemini configuration refusal', () => {
  it.each([undefined, '', '  \t'])(
    'refuses absent or blank configuration (%p)',
    async (value) => {
      const module = await Test.createTestingModule({
        providers: [
          InsightsGeminiService,
          { provide: PrismaService, useValue: {} },
          {
            provide: ConfigService,
            useValue: new ConfigService({ GEMINI_API_KEY: value }),
          },
        ],
      }).compile();
      const service = module.get(InsightsGeminiService);
      const fallback = jest.spyOn(service, 'buildFallbackFromData');
      await expect(service.callGemini({})).rejects.toMatchObject({
        status: 503,
        message: 'GEMINI_NOT_CONFIGURED',
      });
      expect(fallback).not.toHaveBeenCalled();
    },
  );
  it('uses an explicitly configured provider', async () => {
    const module = await Test.createTestingModule({
      providers: [
        InsightsGeminiService,
        { provide: PrismaService, useValue: {} },
        {
          provide: ConfigService,
          useValue: new ConfigService({ GEMINI_API_KEY: 'test-key-1' }),
        },
      ],
    }).compile();
    await expect(
      module.get(InsightsGeminiService).callGemini({}),
    ).resolves.toEqual([]);
  });
});
