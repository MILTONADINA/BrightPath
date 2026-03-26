/**
 * AI API Service
 *
 * Handles AI-powered features: message drafts, homework generation, translation.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface AISettings {
  id: string;
  tenant_id: string;
  templates_enabled: boolean;
  message_suggestions_enabled?: boolean;
  homework_generation_enabled?: boolean;
  translation_enabled?: boolean;
  daily_limit?: number;
  created_at: string;
  updated_at: string;
}

export interface AISuggestionResponse {
  text: string;
  confidence?: number;
}

export interface AIHomeworkInput {
  subject: string;
  topic: string;
  gradeLevel: string;
  difficulty: 'easy' | 'medium' | 'hard';
  questionCount?: number;
}

export interface AIHomeworkResponse {
  title: string;
  instructions: string;
  questions: Array<{
    question: string;
    type: 'multiple_choice' | 'short_answer' | 'essay';
    points: number;
    options?: string[];
    correctAnswer?: string;
  }>;
  totalPoints: number;
}

export interface AITranslationInput {
  text: string;
  from: 'en' | 'fr' | 'sw';
  to: 'en' | 'fr' | 'sw';
}

export interface AITranslationResponse {
  translatedText: string;
  from: string;
  to: string;
}

// ============================================
// Settings Functions
// ============================================

export async function fetchAISettings(_tenantId?: string): Promise<AISettings | null> {
  const { data } = await backendApi.get<AISettings | null>('/ai/settings');
  return data;
}

export async function getOrCreateAISettings(_tenantId?: string): Promise<AISettings> {
  const { data } = await backendApi.get<AISettings>('/ai/settings/ensure');
  return data;
}

export async function updateAISettings(
  _tenantId: string,
  updates: Partial<AISettings>
): Promise<void> {
  await backendApi.patch('/ai/settings', updates);
}

// ============================================
// AI Invocations
// ============================================

export async function suggestMessage(
  context: string,
  recipientType: 'parent' | 'student' | 'staff',
  messageType: 'announcement' | 'reminder' | 'notification' | 'feedback',
  _tenantId?: string
): Promise<AISuggestionResponse> {
  const { data } = await backendApi.post<AISuggestionResponse>('/ai/suggest-message', {
    context,
    recipientType,
    messageType,
  });
  return data;
}

export async function generateHomework(
  input: AIHomeworkInput,
  _tenantId?: string
): Promise<AIHomeworkResponse> {
  const { data } = await backendApi.post<AIHomeworkResponse>('/ai/generate-homework', input);
  return data;
}

export async function translateText(
  input: AITranslationInput,
  _tenantId?: string
): Promise<AITranslationResponse> {
  const { data } = await backendApi.post<AITranslationResponse>('/ai/translate', input);
  return data;
}

// Language options for translation
export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'Français' },
  { code: 'sw', name: 'Kiswahili' },
] as const;

// Message type templates for AI suggestions
export const MESSAGE_TYPE_PROMPTS = {
  announcement: 'Create a formal school announcement',
  reminder: 'Create a friendly reminder message',
  notification: 'Create a brief notification',
  feedback: 'Create constructive feedback',
} as const;
