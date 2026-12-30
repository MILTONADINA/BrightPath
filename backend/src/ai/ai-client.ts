import { Logger, ServiceUnavailableException } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { withProviderEgressDeadline } from '../common/provider-egress-deadline.helper';

export const AI_MODEL = 'claude-haiku-4-5';
export const AI_MAX_TOKENS = 2048;

/**
 * Thin wrapper around the Anthropic SDK used by {@link AiService}. Owns client
 * construction and provider-error mapping so the service stays focused on
 * domain logic. Extracted from ai.service.ts to honour the god-files limit
 * while preserving identical behaviour and error codes.
 */
export class AiClient {
  constructor(private readonly logger: Logger) {}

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
  async invoke(
    params: Anthropic.MessageCreateParamsNonStreaming,
  ): Promise<Anthropic.Message> {
    const client = this.getClient();
    try {
      return await withProviderEgressDeadline(600000, async (signal) =>
        client.messages.create(params, { signal }),
      );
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
  static extractText(message: Anthropic.Message): string {
    return message.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('')
      .trim();
  }
}
