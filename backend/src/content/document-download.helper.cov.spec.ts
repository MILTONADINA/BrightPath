import { BadGatewayException } from '@nestjs/common';
import { ErrorCode } from '../common/errors';
import {
  downloadNameFor,
  releaseDocumentDownload,
  signedDocumentUrl,
} from './document-download.helper';
import { recordDocumentAccess } from './document-access-log.helper';

jest.mock('./document-access-log.helper', () => ({
  recordDocumentAccess: jest.fn(),
}));

const URL_OK =
  'https://x.supabase.co/storage/v1/object/public/docs-bucket/t1/a%20b.pdf?token=z';
function supabaseWith(result: unknown) {
  const createSignedUrl = jest.fn().mockResolvedValue(result);
  const from = jest.fn().mockReturnValue({ createSignedUrl });
  return {
    supabase: { getClient: () => ({ storage: { from } }) } as never,
    createSignedUrl,
    from,
  };
}

describe('signedDocumentUrl', () => {
  it('signs the decoded object path in its bucket as an attachment download', async () => {
    const s = supabaseWith({
      data: { signedUrl: 'https://signed' },
      error: null,
    });
    await expect(signedDocumentUrl(s.supabase, URL_OK, 'a.pdf')).resolves.toBe(
      'https://signed',
    );
    expect(s.from).toHaveBeenCalledWith('docs-bucket');
    expect(s.createSignedUrl).toHaveBeenCalledWith('t1/a b.pdf', 3600, {
      download: 'a.pdf',
    });
  });

  it('omits the download option when no name is given via release', async () => {
    const s = supabaseWith({ data: { signedUrl: 'u' }, error: null });
    (recordDocumentAccess as jest.Mock).mockResolvedValue(undefined);
    await releaseDocumentDownload(
      {} as never,
      s.supabase,
      { id: 'd1', tenant_id: 't1', file_url: URL_OK },
      'u1',
    );
    expect(s.createSignedUrl).toHaveBeenCalledWith(
      't1/a b.pdf',
      3600,
      undefined,
    );
  });

  it.each([
    ['no public-object marker', 'https://x/storage/v1/object/private/b/p.pdf'],
    ['no object path', 'https://x/storage/v1/object/public/bucket-only'],
    ['empty bucket', 'https://x/storage/v1/object/public//p.pdf'],
    ['empty path', 'https://x/storage/v1/object/public/bucket/'],
    ['bad escape', 'https://x/storage/v1/object/public/b/%E0%A4%A'],
  ])(
    'refuses a malformed storage reference (%s) without calling storage',
    async (_n, url) => {
      const s = supabaseWith({ data: { signedUrl: 'u' }, error: null });
      await expect(
        signedDocumentUrl(s.supabase, url, 'n'),
      ).rejects.toBeInstanceOf(BadGatewayException);
      expect(s.createSignedUrl).not.toHaveBeenCalled();
    },
  );

  it('surfaces a provider error or empty URL as a storage dependency failure', async () => {
    for (const result of [
      { data: null, error: { message: 'down' } },
      { data: { signedUrl: '' }, error: null },
    ]) {
      const s = supabaseWith(result);
      await expect(signedDocumentUrl(s.supabase, URL_OK, 'n')).rejects.toThrow(
        'Document download is temporarily unavailable',
      );
    }
  });
});

describe('releaseDocumentDownload receipt ordering', () => {
  it('records the tenant-scoped receipt before signing and mints no URL when it fails', async () => {
    const s = supabaseWith({ data: { signedUrl: 'u' }, error: null });
    (recordDocumentAccess as jest.Mock).mockRejectedValue(new Error('db'));
    await expect(
      releaseDocumentDownload(
        {} as never,
        s.supabase,
        { id: 'd1', tenant_id: 't1', file_url: URL_OK },
        'u1',
        'n',
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.DOCUMENT_DISCLOSURE_RECEIPT_UNAVAILABLE,
    });
    expect(recordDocumentAccess).toHaveBeenCalledWith(
      {},
      't1',
      'd1',
      'u1',
      'downloaded',
    );
    expect(s.createSignedUrl).not.toHaveBeenCalled();
  });
});

describe('downloadNameFor', () => {
  it('prefers the stored safe name and falls back to the file name when blank', () => {
    expect(
      downloadNameFor({ safe_name: 'safe.pdf', file_name: 'Orig Name.pdf' }),
    ).toContain('safe');
    expect(
      downloadNameFor({ safe_name: '  ', file_name: 'Orig Name.pdf' }),
    ).toContain('Orig');
    expect(downloadNameFor({ file_name: 'plain.pdf' })).toContain('plain');
  });
});
