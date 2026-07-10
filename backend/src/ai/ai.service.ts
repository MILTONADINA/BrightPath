import {
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiClient, AI_MODEL, AI_MAX_TOKENS } from './ai-client';
import { AiSettingsStore, AISettings } from './ai-settings.store';

export type { AISettings } from './ai-settings.store';

@Injectable()
export class AiService {
  private readonly client = new AiClient(new Logger(AiService.name));
  private readonly settings: AiSettingsStore;

  constructor(private prisma: PrismaService) {
    this.settings = new AiSettingsStore(prisma);
  }

  // ============================================
  // Settings — delegated to AiSettingsStore
  // ============================================

  getSettings(tenantId: string): Promise<AISettings | null> {
    return this.settings.getSettings(tenantId);
  }

  ensureSettings(tenantId: string): Promise<AISettings> {
    return this.settings.ensureSettings(tenantId);
  }

  updateSettings(
    tenantId: string,
    updates: Partial<AISettings>,
  ): Promise<void> {
    return this.settings.updateSettings(tenantId, updates);
  }

  // ============================================
  // AI Invocations — real Anthropic Claude calls
  // ============================================

  /**
   * Enforce the persisted per-tenant `*_enabled` toggle before spending a paid
   * provider call. Absent settings default to enabled (matches getSettings
   * defaults); an explicit `false` blocks the feature with 403 AI_FEATURE_DISABLED.
   */
  private async assertFeatureEnabled(
    tenantId: string,
    feature:
      | 'message_suggestions_enabled'
      | 'homework_generation_enabled'
      | 'translation_enabled',
  ): Promise<void> {
    if (!tenantId) return;
    const settings = await this.settings.getSettings(tenantId);
    if (settings && settings[feature] === false) {
      throw new ForbiddenException({
        code: 'AI_FEATURE_DISABLED',
        message: 'This AI feature is disabled for your organization.',
      });
    }
  }

  /**
   * Draft a school communication message via Claude. Throws 503
   * AI_NOT_CONFIGURED when no provider key is set (never canned templates).
   */
  async suggestMessage(
    tenantId: string,
    context: string,
    recipientType: string,
    messageType: string,
  ): Promise<{ text: string }> {
    await this.assertFeatureEnabled(tenantId, 'message_suggestions_enabled');
    const audience =
      recipientType === 'parent' ? 'parents/guardians' : recipientType;
    const message = await this.client.invoke({
      model: AI_MODEL,
      max_tokens: AI_MAX_TOKENS,
      system:
        'You are a school administrator assistant. Write clear, professional, ' +
        'concise school communications. Return only the message body — no ' +
        'preamble, no markdown fences, no commentary.',
      messages: [
        {
          role: 'user',
          content:
            `Write a school ${messageType} addressed to ${audience}.\n\n` +
            `Subject/context: ${context}`,
        },
      ],
    });
    return { text: AiClient.extractText(message) };
  }

  /**
   * Generate a homework assignment as structured JSON via Claude. Throws 503
   * AI_NOT_CONFIGURED when no provider key is set (never fabricated questions).
   */
  async generateHomework(
    tenantId: string,
    input: {
      subject: string;
      topic: string;
      gradeLevel: string;
      difficulty: string;
      questionCount?: number;
    },
  ): Promise<{
    title: string;
    instructions: string;
    questions: unknown[];
    totalPoints: number;
  }> {
    await this.assertFeatureEnabled(tenantId, 'homework_generation_enabled');
    const count = input.questionCount ?? 5;
    const message = await this.client.invoke({
      model: AI_MODEL,
      max_tokens: AI_MAX_TOKENS,
      system:
        'You are a teacher creating homework. Respond with ONLY valid JSON ' +
        '(no markdown fences, no prose) matching exactly this shape: ' +
        '{"title": string, "instructions": string, "questions": ' +
        '[{"question": string, "type": "multiple_choice"|"short_answer", ' +
        '"points": number, "options"?: string[]}], "totalPoints": number}.',
      messages: [
        {
          role: 'user',
          content:
            `Create ${count} ${input.difficulty} homework questions for ` +
            `${input.gradeLevel} on the topic "${input.topic}" in ` +
            `${input.subject}. Multiple-choice questions must include an ` +
            `"options" array; short-answer questions must omit it.`,
        },
      ],
    });
    const raw = AiClient.extractText(message);
    let parsed: {
      title?: string;
      instructions?: string;
      questions?: unknown[];
      totalPoints?: number;
    };
    try {
      parsed = JSON.parse(raw) as typeof parsed;
    } catch {
      throw new ServiceUnavailableException({
        code: 'AI_RESPONSE_INVALID',
        message: 'The AI provider returned an unparseable homework response.',
      });
    }
    const questions = Array.isArray(parsed.questions) ? parsed.questions : [];
    return {
      title: parsed.title ?? `${input.subject} - ${input.topic}`,
      instructions:
        parsed.instructions ??
        `Complete the following questions about ${input.topic}.`,
      questions,
      totalPoints:
        typeof parsed.totalPoints === 'number'
          ? parsed.totalPoints
          : questions.length * 10,
    };
  }

  /**
   * Translate text via Claude. Throws 503 AI_NOT_CONFIGURED when no provider
   * key is set — NEVER echoes untranslated text labelled as a translation.
   */
  async translate(
    tenantId: string,
    text: string,
    from: string,
    to: string,
  ): Promise<{ translatedText: string; from: string; to: string }> {
    await this.assertFeatureEnabled(tenantId, 'translation_enabled');
    const message = await this.client.invoke({
      model: AI_MODEL,
      max_tokens: AI_MAX_TOKENS,
      system:
        'You are a professional translator. Translate the user text from the ' +
        'source language to the target language. Return ONLY the translated ' +
        'text — no quotes, no labels, no notes.',
      messages: [
        {
          role: 'user',
          content: `Translate from ${from} to ${to}:\n\n${text}`,
        },
      ],
    });
    return { translatedText: AiClient.extractText(message), from, to };
  }
}
