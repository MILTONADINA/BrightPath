import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { AiClient, AI_MODEL } from './ai-client';
import { localHttpTrickle } from '../common/local-http-trickle.spec-helper';

// INV-SEC-125: use the installed SDK, including its real response JSON parser.
describe('AI SDK absolute deadline', () => {
  const originalFetch = globalThis.fetch;
  let wire: Awaited<ReturnType<typeof localHttpTrickle>>;
  beforeEach(async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    wire = await localHttpTrickle(200, 10000);
    jest.replaceProperty(process, 'env', {
      ...process.env,
      ANTHROPIC_API_KEY: 'local-deadline-test-key',
    });
  });
  afterEach(async () => {
    await wire.cleanup();
    jest.restoreAllMocks();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('aborts a never-ending SDK body at the existing 600000ms budget', async () => {
    let signal: AbortSignal | null | undefined;
    let parsing = false;
    jest.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      signal = init?.signal;
      const response = await originalFetch(wire.url, init);
      const json = response.json.bind(response);
      jest.spyOn(response, 'json').mockImplementation(() => {
        parsing = true;
        return json();
      });
      return response;
    });
    const logger = new Logger('AiDeadlineTest');
    jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    let settled = false;
    let error: unknown;
    const pending = new AiClient(logger)
      .invoke({
        model: AI_MODEL,
        max_tokens: 1,
        messages: [{ role: 'user', content: 'test' }],
      })
      .catch((failure: unknown) => {
        error = failure;
      })
      .finally(() => {
        settled = true;
      });
    await wire.flushUntil(() => parsing);
    await jest.advanceTimersByTimeAsync(599999);
    expect(wire.chunks).toBeGreaterThan(2);
    expect(settled).toBe(false);
    expect(wire.closed).toBe(0);
    await jest.advanceTimersByTimeAsync(1);
    await wire.flushUntil(() => settled);
    await pending;
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    if (!(error instanceof ServiceUnavailableException)) throw error;
    expect(error.getResponse()).toMatchObject({ code: 'AI_UNAVAILABLE' });
    expect(signal?.aborted).toBe(true);
    await wire.flushUntil(() => wire.closed === 1);
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });
});
