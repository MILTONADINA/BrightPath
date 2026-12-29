import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { InsightsGeminiService } from './insights-gemini.service';
import { InsightsService } from './insights.service';

const generateContent = jest.fn();
jest.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn(() => ({
    getGenerativeModel: () => ({ generateContent }),
  })),
}));

const measured = {
  attendanceRate: 90,
  totalAbsent: 10,
  avgScore: 70,
  failingStudents: 0,
  collectionRate: 90,
  outstanding: '0.00',
  overdueCount: 0,
};

async function build(apiKey?: string, prisma: object = {}) {
  const module = await Test.createTestingModule({
    providers: [
      InsightsService,
      InsightsGeminiService,
      { provide: PrismaService, useValue: prisma },
      { provide: ConfigService, useValue: { get: () => apiKey } },
    ],
  }).compile();
  return {
    service: module.get(InsightsService),
    gemini: module.get(InsightsGeminiService),
  };
}

describe('Feature 63 FR-019 insight honesty', () => {
  it('labels the rule-based fallback RULES', async () => {
    const { gemini } = await build();
    const insights = await gemini.callGemini({ ...measured });
    expect(insights.map((insight) => insight.source)).toEqual(['RULES']);
  });

  it('labels a model answer AI whatever the model claims', async () => {
    const { gemini } = await build('key');
    generateContent.mockResolvedValue({
      response: {
        text: () =>
          '{"insights":[{"category":"academic","severity":"info","title":"t","description":"d","affectedCount":1,"source":"RULES"}]}',
      },
    });
    const insights = await gemini.callGemini({ ...measured });
    expect(insights.map((insight) => insight.source)).toEqual(['AI']);
  });

  it('labels the placeholder UNAVAILABLE', async () => {
    const { service } = await build();
    jest
      .spyOn(service, 'gatherTenantData')
      .mockRejectedValue(new Error('down'));
    const insights = await service.getFallbackInsights('tenant-1');
    expect(insights.map((insight) => insight.source)).toEqual(['UNAVAILABLE']);
  });

  it.each([
    ['attendanceRate', 'attendance'],
    ['avgScore', 'average score'],
    ['collectionRate', 'fee collection'],
  ])(
    'never states an unmeasured %s as a figure or as on track',
    async (key, label) => {
      const { gemini } = await build();
      const insights = gemini.buildFallbackFromData({
        ...measured,
        [key]: null,
      });
      expect(insights).toHaveLength(1);
      expect(insights[0].title).toBe('Not enough records to assess');
      expect(insights[0].description).toContain(`No records for ${label}`);
      expect(insights[0].description).not.toMatch(/null|\b0%/);
    },
  );

  it('raises no finding from records that do not exist', async () => {
    const { gemini } = await build();
    const insights = gemini.buildFallbackFromData({
      ...measured,
      attendanceRate: null,
      avgScore: null,
      collectionRate: null,
    });
    expect(insights.map((insight) => insight.severity)).toEqual(['info']);
  });

  it('reads rates with no records behind them as unmeasured', async () => {
    const nothing = {
      count: () => Promise.resolve(0),
      aggregate: () =>
        Promise.resolve({
          _avg: { percentage: null },
          _count: { _all: 0 },
          _sum: { total_amount: null, amount_paid: null },
        }),
      findMany: () => Promise.resolve([]),
      findFirst: () => Promise.resolve(null),
      findUnique: () => Promise.resolve(null),
      groupBy: () => Promise.resolve([]),
    };
    const { gemini } = await build(undefined, {
      students: nothing,
      attendance_entries: nothing,
      grades: nothing,
      invoices: nothing,
      tenants: { findUnique: () => Promise.resolve({ currency: 'KES' }) },
      organizations: nothing,
      schools: nothing,
      tenant_settings: nothing,
    });
    const data = await gemini.gatherTenantData('tenant-1');
    expect(data).toMatchObject({
      attendanceRate: null,
      avgScore: null,
      collectionRate: null,
      failingStudents: 0,
    });
  });

  it('keeps a finding on a measured figure when another is unmeasured', async () => {
    const { gemini } = await build();
    const insights = gemini.buildFallbackFromData({
      ...measured,
      attendanceRate: 0,
      collectionRate: null,
      failingStudents: 3,
      avgScore: null,
    });
    expect(insights.map((insight) => insight.title)).toEqual([
      'Attendance rate is 0%',
      // What is counted is grade records, not learners.
      '3 grade records below 50%',
    ]);
    expect(insights[1].description).not.toContain('Average score');
  });
});
