import type { FileLifecycleScope } from './file-lifecycle.types';

/**
 * Document producers belong to their domain features (report cards,
 * transcripts, payslips, receipts). This feature supplies only the issuance
 * record and state rules they call. No producer is registered in release 1
 * (OWNER-EXPORT-001), so every purpose is refused as not enabled.
 */
export const DOCUMENT_PRODUCERS = Symbol('DOCUMENT_PRODUCERS');

export interface RenderedDocument {
  bytes: Buffer;
  contentType: string;
}

export interface DocumentProducer {
  readonly purpose: string;
  readonly subjectType: string;
  readonly templateId: string;
  readonly templateVersion: string;
  /** Read the complete authoritative source set, scoped to tenant + school. */
  readSources(
    scope: FileLifecycleScope,
    subjectId: string,
  ): Promise<Record<string, unknown>>;
  /** Render ONLY from the frozen source set (never live reads). */
  render(
    frozenSources: Record<string, unknown>,
    locale: string,
  ): Promise<RenderedDocument>;
}

/**
 * Issuer key custody (FR-011). The key binds the exact artifact bytes to an
 * issuer identity; no upload or scan status can stand in for it. No key is
 * configured in release 1, so issuance refuses with DOCUMENT.ISSUER.REQUIRED.
 */
export const ISSUER_KEYRING = Symbol('ISSUER_KEYRING');

export interface IssuerKey {
  keyId: string;
  sign(payload: Buffer): Promise<string>;
}

export interface IssuerKeyringPort {
  activeKey(tenantId: string): Promise<IssuerKey | null>;
  verify(keyId: string, payload: Buffer, signature: string): Promise<boolean>;
}

export class UnconfiguredIssuerKeyring implements IssuerKeyringPort {
  activeKey(): Promise<IssuerKey | null> {
    return Promise.resolve(null);
  }
  verify(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** The exact bytes an issuer signature binds. */
export function issuancePayload(row: {
  id: string;
  tenant_id: string;
  artifact_digest: string | null;
  source_digest: string | null;
  template_version: string;
}): Buffer {
  return Buffer.from(
    [
      row.tenant_id,
      row.id,
      row.artifact_digest,
      row.source_digest,
      row.template_version,
    ].join('\n'),
  );
}
