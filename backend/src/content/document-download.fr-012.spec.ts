import { readFileSync } from 'fs';
import { join } from 'path';
import {
  DIRECT_DOCUMENT_CAPABILITY_TTL_SECONDS,
  directDocumentCapability,
  DOCUMENT_RECALL_LIMIT_STATEMENT,
  documentRenewalDecision,
  proxyBoundaryDecision,
} from '../common/document-capability-policy.helper';
import {
  signedDocumentUrl,
  type DocumentSigningClient,
} from './document-download.helper';

/**
 * FR-012 (BPB-API-COHORT-EXPORT, BP-EXPORT-DOWNLOAD-001): a direct document
 * capability is short-lived, one-purpose and bounded by its expiry; a proxy
 * stops at its next boundary; delivered bytes are never claimed recalled.
 */

const RUNBOOK = join(
  __dirname,
  '..',
  '..',
  '..',
  'docs',
  'runbooks',
  'document-download-recall-limit.md',
);

const FILE_URL =
  'https://example.supabase.co/storage/v1/object/public/documents/tenant-1/report.pdf';

function fakeSupabase(createSignedUrl: jest.Mock) {
  const from = jest.fn(() => ({ createSignedUrl }));
  const client: DocumentSigningClient = {
    getClient: () => ({ storage: { from } }),
  };
  return { client, from };
}

describe('FR-012 direct document capability', () => {
  it('FR-012 the minted download URL uses the policy lifetime and is never longer', async () => {
    const createSignedUrl = jest.fn().mockResolvedValue({
      data: { signedUrl: 'https://signed.example/report.pdf?token=t' },
      error: null,
    });
    const supabase = fakeSupabase(createSignedUrl);

    const url = await signedDocumentUrl(supabase.client, FILE_URL);

    expect(url).toBe('https://signed.example/report.pdf?token=t');
    expect(supabase.from).toHaveBeenCalledWith('documents');
    expect(createSignedUrl).toHaveBeenCalledWith(
      'tenant-1/report.pdf',
      DIRECT_DOCUMENT_CAPABILITY_TTL_SECONDS,
    );
    expect(DIRECT_DOCUMENT_CAPABILITY_TTL_SECONDS).toBeLessThanOrEqual(3600);
  });

  it('FR-012 the capability is one-purpose and bounded by expiry, and a longer lifetime is refused', () => {
    expect(directDocumentCapability()).toEqual({
      purpose: 'DOCUMENT_DOWNLOAD',
      singlePurpose: true,
      ttlSeconds: 3600,
      cutoff: 'EXPIRY',
    });
    expect(() => directDocumentCapability(3601)).toThrow(
      'outside the accepted bound',
    );
    expect(() => directDocumentCapability(0)).toThrow(
      'outside the accepted bound',
    );
  });

  it('FR-012 a storage failure releases no URL', async () => {
    const createSignedUrl = jest.fn().mockResolvedValue({
      data: null,
      error: { message: 'boom' },
    });
    await expect(
      signedDocumentUrl(fakeSupabase(createSignedUrl).client, FILE_URL),
    ).rejects.toThrow('Document download is temporarily unavailable');
  });
});

describe('FR-012 revocation boundary', () => {
  it('FR-012 renewal is denied once access is revoked or no longer authorized', () => {
    expect(
      documentRenewalDecision({ revoked: true, accessStillAuthorized: true }),
    ).toEqual({ allowed: false, reason: 'REVOKED' });
    expect(
      documentRenewalDecision({ revoked: false, accessStillAuthorized: false }),
    ).toEqual({ allowed: false, reason: 'UNAUTHORIZED' });
    expect(
      documentRenewalDecision({ revoked: false, accessStillAuthorized: true }),
    ).toEqual({ allowed: true });
  });

  it('FR-012 a proxy stops at its next boundary after revocation and continues otherwise', () => {
    expect(proxyBoundaryDecision({ revokedBeforeBoundary: true })).toBe(
      'STOP_AT_BOUNDARY',
    );
    expect(proxyBoundaryDecision({ revokedBeforeBoundary: false })).toBe(
      'CONTINUE',
    );
  });
});

describe('FR-012 recall-limit copy', () => {
  const runbook = readFileSync(RUNBOOK, 'utf8');

  it('FR-012 the runbook carries the shared recall-limit statement', () => {
    expect(runbook).toContain(DOCUMENT_RECALL_LIMIT_STATEMENT);
  });

  it('FR-012 the runbook never claims that delivered bytes can be recalled', () => {
    expect(runbook).not.toMatch(/\b(will|can) be recalled/i);
    expect(runbook).toMatch(/not recall/i);
  });
});
