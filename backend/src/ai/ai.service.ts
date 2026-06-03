import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
  constructor(private prisma: PrismaService) {}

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
  // AI Invocations (Stub implementations)
  // ============================================

  suggestMessage(context: string, recipientType: string, messageType: string) {
    // Stub: In production, integrate with OpenAI/Claude API
    const templates: Record<string, string> = {
      announcement: `Dear ${recipientType === 'parent' ? 'Parents/Guardians' : 'Students'},\n\nWe would like to inform you about ${context}.\n\nBest regards,\nSchool Administration`,
      reminder: `Friendly Reminder: ${context}\n\nPlease ensure this is addressed at your earliest convenience.`,
      notification: `Important Notice: ${context}`,
      feedback: `We appreciate your efforts. Regarding ${context}, we have the following feedback...`,
    };

    return {
      text: templates[messageType] ?? templates.notification,
      confidence: 0.85,
    };
  }

  generateHomework(input: {
    subject: string;
    topic: string;
    gradeLevel: string;
    difficulty: string;
    questionCount?: number;
  }) {
    // Stub: In production, integrate with AI API
    const count = input.questionCount ?? 5;
    const questions = Array.from({ length: count }, (_, i) => ({
      question: `Question ${i + 1} about ${input.topic} in ${input.subject}`,
      type: i % 2 === 0 ? 'multiple_choice' : 'short_answer',
      points: 10,
      options:
        i % 2 === 0
          ? ['Option A', 'Option B', 'Option C', 'Option D']
          : undefined,
    }));

    return {
      title: `${input.subject} - ${input.topic} (${input.gradeLevel})`,
      instructions: `Complete the following ${count} questions about ${input.topic}.`,
      questions,
      totalPoints: count * 10,
    };
  }

  translate(text: string, from: string, to: string) {
    // Stub: In production, integrate with translation API
    return {
      translatedText: `[Translated from ${from} to ${to}]: ${text}`,
      from,
      to,
    };
  }
}
