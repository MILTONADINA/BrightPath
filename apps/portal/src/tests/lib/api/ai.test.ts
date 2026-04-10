/**
 * Tests for lib/api/ai.ts
 *
 * Note: ai.ts imports from '@/lib/api/backendApi'
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

import {
  fetchAISettings,
  getOrCreateAISettings,
  updateAISettings,
  suggestMessage,
  generateHomework,
  translateText,
  SUPPORTED_LANGUAGES,
  MESSAGE_TYPE_PROMPTS,
} from '@/lib/api/ai';

describe('api/ai', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: null });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({});
  });

  // ---- Settings ----

  it('fetchAISettings calls GET /ai/settings', async () => {
    mockGet.mockResolvedValue({ data: { id: 's1', templates_enabled: true } });
    const result = await fetchAISettings('t1');
    expect(mockGet).toHaveBeenCalledWith('/ai/settings');
    expect(result!.templates_enabled).toBe(true);
  });

  it('fetchAISettings returns null when no settings', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await fetchAISettings();
    expect(result).toBeNull();
  });

  it('getOrCreateAISettings calls GET /ai/settings/ensure', async () => {
    mockGet.mockResolvedValue({ data: { id: 's1', templates_enabled: false } });
    const result = await getOrCreateAISettings();
    expect(mockGet).toHaveBeenCalledWith('/ai/settings/ensure');
    expect(result).toBeDefined();
  });

  it('updateAISettings calls PATCH /ai/settings', async () => {
    mockPatch.mockResolvedValue({});
    await updateAISettings('t1', { templates_enabled: true });
    expect(mockPatch).toHaveBeenCalledWith('/ai/settings', { templates_enabled: true });
  });

  // ---- Message Suggestions ----

  it('suggestMessage calls POST /ai/suggest-message', async () => {
    mockPost.mockResolvedValue({ data: { text: 'Dear Parent...' } });
    const result = await suggestMessage('report card', 'parent', 'notification');
    expect(mockPost).toHaveBeenCalledWith('/ai/suggest-message', {
      context: 'report card',
      recipientType: 'parent',
      messageType: 'notification',
    });
    expect(result.text).toBe('Dear Parent...');
  });

  it('suggestMessage works for staff recipient and announcement type', async () => {
    mockPost.mockResolvedValue({ data: { text: 'Staff meeting reminder', confidence: 0.9 } });
    const result = await suggestMessage('staff meeting', 'staff', 'announcement');
    expect(mockPost).toHaveBeenCalledWith('/ai/suggest-message', expect.objectContaining({
      recipientType: 'staff',
      messageType: 'announcement',
    }));
    expect(result.confidence).toBe(0.9);
  });

  // ---- Homework Generation ----

  it('generateHomework calls POST /ai/generate-homework', async () => {
    const input = {
      subject: 'Math',
      topic: 'Algebra',
      gradeLevel: 'Grade 7',
      difficulty: 'medium' as const,
      questionCount: 5,
    };
    mockPost.mockResolvedValue({
      data: {
        title: 'Algebra Homework',
        instructions: 'Solve the following',
        questions: [],
        totalPoints: 50,
      },
    });
    const result = await generateHomework(input);
    expect(mockPost).toHaveBeenCalledWith('/ai/generate-homework', input);
    expect(result.title).toBe('Algebra Homework');
    expect(result.totalPoints).toBe(50);
  });

  it('generateHomework passes difficulty levels correctly', async () => {
    mockPost.mockResolvedValue({ data: { title: 'Easy Q', instructions: '', questions: [], totalPoints: 10 } });
    await generateHomework({ subject: 'Science', topic: 'Plants', gradeLevel: 'Grade 3', difficulty: 'easy' });
    expect(mockPost).toHaveBeenCalledWith('/ai/generate-homework', expect.objectContaining({ difficulty: 'easy' }));
  });

  // ---- Translation ----

  it('translateText calls POST /ai/translate', async () => {
    mockPost.mockResolvedValue({
      data: { translatedText: 'Bonjour', from: 'en', to: 'fr' },
    });
    const result = await translateText({ text: 'Hello', from: 'en', to: 'fr' });
    expect(mockPost).toHaveBeenCalledWith('/ai/translate', { text: 'Hello', from: 'en', to: 'fr' });
    expect(result.translatedText).toBe('Bonjour');
    expect(result.from).toBe('en');
    expect(result.to).toBe('fr');
  });

  it('translateText supports sw language', async () => {
    mockPost.mockResolvedValue({ data: { translatedText: 'Habari', from: 'en', to: 'sw' } });
    await translateText({ text: 'Hello', from: 'en', to: 'sw' });
    expect(mockPost).toHaveBeenCalledWith('/ai/translate', expect.objectContaining({ to: 'sw' }));
  });

  // ---- Constants ----

  it('SUPPORTED_LANGUAGES contains en, fr, sw', () => {
    const codes = SUPPORTED_LANGUAGES.map(l => l.code);
    expect(codes).toContain('en');
    expect(codes).toContain('fr');
    expect(codes).toContain('sw');
  });

  it('MESSAGE_TYPE_PROMPTS has all required keys', () => {
    expect(MESSAGE_TYPE_PROMPTS).toHaveProperty('announcement');
    expect(MESSAGE_TYPE_PROMPTS).toHaveProperty('reminder');
    expect(MESSAGE_TYPE_PROMPTS).toHaveProperty('notification');
    expect(MESSAGE_TYPE_PROMPTS).toHaveProperty('feedback');
  });
});
