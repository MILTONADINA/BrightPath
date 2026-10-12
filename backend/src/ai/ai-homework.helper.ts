import { ServiceUnavailableException } from '@nestjs/common';
import type Anthropic from '@anthropic-ai/sdk';

/**
 * Response shape for AiService.generateHomework, enforced by the API through
 * `output_config.format` (structured outputs). Lives outside ai.service.ts to
 * keep that file under the god-files limit.
 */
export const HOMEWORK_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    instructions: { type: 'string' },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          type: { type: 'string', enum: ['multiple_choice', 'short_answer'] },
          points: { type: 'number' },
          options: { type: 'array', items: { type: 'string' } },
        },
        required: ['question', 'type', 'points'],
        additionalProperties: false,
      },
    },
    totalPoints: { type: 'number' },
  },
  required: ['title', 'instructions', 'questions', 'totalPoints'],
  additionalProperties: false,
} as const;

export interface ParsedHomework {
  title?: string;
  instructions?: string;
  questions?: unknown[];
  totalPoints?: number;
}

/**
 * Structured outputs guarantee schema-valid JSON except when the model
 * refuses or is cut off at max_tokens, so both are rejected before parsing.
 */
export function parseHomeworkResponse(
  stopReason: Anthropic.Message['stop_reason'],
  raw: string,
): ParsedHomework {
  if (stopReason === 'refusal') {
    throw new ServiceUnavailableException({
      code: 'AI_RESPONSE_INVALID',
      message: 'The AI provider declined to generate this homework.',
    });
  }
  const invalid = new ServiceUnavailableException({
    code: 'AI_RESPONSE_INVALID',
    message: 'The AI provider returned an unparseable homework response.',
  });
  if (stopReason === 'max_tokens') throw invalid;
  try {
    return JSON.parse(raw) as ParsedHomework;
  } catch {
    throw invalid;
  }
}
