import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { PrismaService } from '../prisma/prisma.service';

const AI_MODEL = 'claude-haiku-4-5';
const AI_MAX_TOKENS = 2048;

export interface AISettings {
  id: string;
  tenant_id: string;
  templates_enabled: boolean;
  message_suggestions_enabled: boolean;
  homework_generation_enabled: boolean;
  translation_enabled: boolean;
  daily_limit: number;
  created_at: Date | null;
  updated_at: Date | null;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Construct the Anthropic client from ANTHROPIC_API_KEY. When the key is
   * absent we throw a 503 with code AI_NOT_CONFIGURED rather than fabricate
   * output — the portal AI pages catch this and render a disabled state.
   */
  private getClient(): Anthropic {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new ServiceUnavailableException({
        code: 'AI_NOT_CONFIGURED',
        message:
          'AI features are not configured. Set ANTHROPIC_API_KEY to enable them.',
      });
    }
    return new Anthropic({ apiKey });
  }

  /**
   * Call Claude, converting provider failures (rate limit, credit, network)
   * into a clean 503 AI_UNAVAILABLE — never leaking the raw provider error or
   * surfacing it as a 500. getClient()'s AI_NOT_CONFIGURED 503 still propagates.
   */
  private async invoke(
    params: Anthropic.MessageCreateParamsNonStreaming,
  ): Promise<Anthropic.Message> {
    const client = this.getClient();
    try {
      return await client.messages.create(params);
    } catch (err) {
      if (err instanceof ServiceUnavailableException) throw err;
      this.logger.warn(
        `Anthropic call failed: ${err instanceof Error ? err.message : String(err)}`,
      );
      throw new ServiceUnavailableException({
        code: 'AI_UNAVAILABLE',
        message:
          'AI features are temporarily unavailable. Please try again later.',
      });
    }
  }

  /** Extract the concatenated text from a Claude message response. */
  private static extractText(message: Anthropic.Message): string {
    return message.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('')
      .trim();
  }

  // ============================================
  // Settings
  // ============================================

  async getSettings(tenantId: string): Promise<AISettings | null> {
    const record = await this.prisma.tenant_settings.findFirst({
      where: { tenant_id: tenantId, setting_category: 'ai_settings' },
    });

    if (!record) return null;

    const data = record.settings as Record<string, unknown>;
    return {
      id: record.id,
      tenant_id: tenantId,
      templates_enabled: Boolean(data?.templates_enabled ?? true),
      message_suggestions_enabled: Boolean(
        data?.message_suggestions_enabled ?? true,
      ),
      homework_generation_enabled: Boolean(
        data?.homework_generation_enabled ?? true,
      ),
      translation_enabled: Boolean(data?.translation_enabled ?? true),
      daily_limit: Number(data?.daily_limit ?? 100),
      created_at: record.created_at,
      updated_at: record.updated_at,
    };
  }

  async ensureSettings(tenantId: string): Promise<AISettings> {
    const existing = await this.getSettings(tenantId);
    if (existing) return existing;

    const defaultSettings = {
      templates_enabled: true,
      message_suggestions_enabled: true,
      homework_generation_enabled: true,
      translation_enabled: true,
      daily_limit: 100,
    };

    const created = await this.prisma.tenant_settings.create({
      data: {
        tenant_id: tenantId,
        setting_category: 'ai_settings',
        settings: defaultSettings,
      },
    });

    return {
      id: created.id,
      tenant_id: tenantId,
      ...defaultSettings,
      created_at: created.created_at,
      updated_at: created.updated_at,
    };
  }

  async updateSettings(
    tenantId: string,
    updates: Partial<AISettings>,
  ): Promise<void> {
    const existing = await this.prisma.tenant_settings.findFirst({
      where: { tenant_id: tenantId, setting_category: 'ai_settings' },
    });

    if (!existing) {
      throw new NotFoundException('AI settings not found');
    }

    const currentValue = existing.settings as Record<string, unknown>;

    await this.prisma.tenant_settings.update({
      where: { id: existing.id },
      data: {
        settings: { ...currentValue, ...updates },
        updated_at: new Date(),
      },
    });
  }

  // ============================================
  // AI Invocations — real Anthropic Claude calls
  // ============================================

  /**
   * Draft a school communication message via Claude. Throws 503
   * AI_NOT_CONFIGURED when no provider key is set (never canned templates).
   */
  async suggestMessage(
    context: string,
    recipientType: string,
    messageType: string,
  ): Promise<{ text: string }> {
    const audience =
      recipientType === 'parent' ? 'parents/guardians' : recipientType;
    const message = await this.invoke({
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
    return { text: AiService.extractText(message) };
  }

  /**
   * Generate a homework assignment as structured JSON via Claude. Throws 503
   * AI_NOT_CONFIGURED when no provider key is set (never fabricated questions).
   */
  async generateHomework(input: {
    subject: string;
    topic: string;
    gradeLevel: string;
    difficulty: string;
    questionCount?: number;
  }): Promise<{
    title: string;
    instructions: string;
    questions: unknown[];
    totalPoints: number;
  }> {
    const count = input.questionCount ?? 5;
    const message = await this.invoke({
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
    const raw = AiService.extractText(message);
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
    text: string,
    from: string,
    to: string,
  ): Promise<{ translatedText: string; from: string; to: string }> {
    const message = await this.invoke({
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
    return { translatedText: AiService.extractText(message), from, to };
  }
}
