/* Test-only document producer and issuer keyring for feature 54 issuance specs. */
import { createHmac } from 'crypto';
import type {
  DocumentProducer,
  IssuerKey,
  IssuerKeyringPort,
  RenderedDocument,
} from './issued-document.ports';
import { canonicalJson } from './issued-document-freeze.helper';

export const SUBJECT = '88888888-8888-4888-8888-888888888888';

/** A producer whose live source can be changed mid-generation. */
export class FakeReportProducer implements DocumentProducer {
  readonly purpose = 'report_card';
  readonly subjectType = 'student';
  readonly templateId = 'report-card';
  readonly templateVersion = '1';
  live: Record<string, unknown> = { results: [{ subject: 'math', score: 71 }] };
  /** Hook run inside render, after the frozen set was handed in. */
  duringRender?: () => void;
  failRender = false;

  readSources(): Promise<Record<string, unknown>> {
    return Promise.resolve(
      JSON.parse(JSON.stringify(this.live)) as Record<string, unknown>,
    );
  }

  render(
    frozen: Record<string, unknown>,
    locale: string,
  ): Promise<RenderedDocument> {
    // The injected hook throws inside the executor, so it rejects.
    return new Promise<RenderedDocument>((resolve) => {
      this.duringRender?.();
      if (this.failRender) throw new Error('renderer killed');
      resolve({
        bytes: Buffer.from(`%PDF-1.7\n${locale}\n${canonicalJson(frozen)}`),
        contentType: 'application/pdf',
      });
    });
  }
}

export class FakeKeyring implements IssuerKeyringPort {
  constructor(
    private readonly secret: string | null = 'test-only-key-material',
  ) {}
  activeKey(): Promise<IssuerKey | null> {
    if (!this.secret) return Promise.resolve(null);
    const secret = this.secret;
    return Promise.resolve({
      keyId: 'test-key-1',
      sign: (payload) =>
        Promise.resolve(
          createHmac('sha256', secret).update(payload).digest('hex'),
        ),
    });
  }
  verify(keyId: string, payload: Buffer, signature: string): Promise<boolean> {
    if (!this.secret || keyId !== 'test-key-1') return Promise.resolve(false);
    return Promise.resolve(
      createHmac('sha256', this.secret).update(payload).digest('hex') ===
        signature,
    );
  }
}
