import type { PlatformPaymentTransport } from './platform-payment-contract';
import { PlatformPaymentError, refuse } from './platform-payment-helper';

type Request = Parameters<PlatformPaymentTransport['request']>[0];
const ORIGINS = new Set([
  'https://api.stripe.com',
  'https://sandbox.safaricom.co.ke',
]);

const MAX_RESPONSE_BYTES = 65536;

/** One absolute budget covers headers AND body; redirects cannot carry custody. */
export class PlatformPaymentHttpTransport implements PlatformPaymentTransport {
  constructor(private readonly send: typeof fetch = fetch) {}

  async request(input: Request) {
    const url = new URL(input.url);
    if (
      !ORIGINS.has(url.origin) ||
      url.username ||
      url.password ||
      url.hash ||
      !Number.isSafeInteger(input.timeoutMs) ||
      input.timeoutMs <= 0 ||
      input.timeoutMs > 15000
    )
      refuse('PROVIDER_NOT_CONFIGURED');
    const controller = new AbortController();
    let activeReader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const deadline = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error('PROVIDER_OUTCOME_UNKNOWN'));
      }, input.timeoutMs);
    });
    const perform = async () => {
      const response = await this.send(url, {
        method: input.method,
        headers: input.headers,
        body: input.body,
        redirect: 'error',
        signal: controller.signal,
      });
      if (!response.body) return refuse('PROVIDER_OUTCOME_UNKNOWN');
      const reader = response.body.getReader();
      activeReader = reader;
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        for (;;) {
          const next = await reader.read();
          if (next.done) break;
          size += next.value.byteLength;
          if (size > MAX_RESPONSE_BYTES)
            throw new PlatformPaymentError('PROVIDER_OUTCOME_UNKNOWN');
          chunks.push(next.value);
        }
        const body: unknown = JSON.parse(
          Buffer.concat(chunks).toString('utf8'),
        );
        return { status: response.status, body };
      } finally {
        void reader.cancel().catch(() => undefined);
      }
    };
    try {
      return await Promise.race([perform(), deadline]);
    } catch {
      return refuse('PROVIDER_OUTCOME_UNKNOWN');
    } finally {
      clearTimeout(timer!);
      controller.abort();
      void activeReader?.cancel().catch(() => undefined);
    }
  }
}
