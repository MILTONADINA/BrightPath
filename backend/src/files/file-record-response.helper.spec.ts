import { toFileResponse, FileRecord } from './file-record-response.helper';
import { FileIngestState } from './file-ingest-state';

/**
 * INV-STORAGE-005: a confirm or read response carries the opaque file id and
 * metadata — never the provider object path the server chose.
 */
describe('toFileResponse', () => {
  const PATH = 'tenant-1/document/2026/0f0e-secret-key.pdf';
  const record = (over: Partial<FileRecord> = {}): FileRecord => ({
    id: 'file-1',
    tenant_id: 'tenant-1',
    path: PATH,
    file_name: 'report.pdf',
    mime_type: 'application/pdf',
    size_bytes: BigInt(2048),
    category: 'document',
    url: '',
    entity_type: null,
    entity_id: null,
    uploaded_by: 'user-1',
    created_at: new Date('2026-10-07T00:00:00Z'),
    deleted_at: null,
    ingest_state: FileIngestState.QUARANTINED,
    ...over,
  });

  it('never projects the provider path, under any key', () => {
    const out = toFileResponse(record());
    expect(out).not.toHaveProperty('path');
    expect(JSON.stringify(out)).not.toContain(PATH);
    expect(out).toMatchObject({
      id: 'file-1',
      tenantId: 'tenant-1',
      filename: 'report.pdf',
      fileSize: 2048,
      ingestState: FileIngestState.QUARANTINED,
    });
  });

  it('preserves the stored uploader, including a legacy null', () => {
    expect(toFileResponse(record()).uploadedBy).toBe('user-1');
    expect(toFileResponse(record({ uploaded_by: null })).uploadedBy).toBeNull();
  });

  it('carries a signed URL only when the guarded read passes one', () => {
    expect(toFileResponse(record()).signedUrl).toBeUndefined();
    expect(
      toFileResponse(
        record({ ingest_state: FileIngestState.USABLE }),
        'https://signed.example/x?token=t',
      ).signedUrl,
    ).toBe('https://signed.example/x?token=t');
  });
});
