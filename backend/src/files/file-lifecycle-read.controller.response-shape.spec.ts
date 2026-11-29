import { publishedBinarySuccess } from '../common/testing/binary-response.spec-helper';
import { FileLifecycleReadController } from './file-lifecycle-read.controller';
import { proxyResponseHeaders } from './files-proxy-stream.helper';

/**
 * INV-CONTRACT-023: the content read answers bytes (files-proxy-stream.helper.ts
 * writes them with `proxyResponseHeaders`), so its 200 publishes a binary
 * string under the produced media type. That type is the header's fallback
 * for a record without a stored mime type; a stored mime type is sent as is.
 */
describe('INV-CONTRACT-023 file content read publishes a binary 200', () => {
  it('content: binary schema under the Content-Type the proxy falls back to', () => {
    const published = publishedBinarySuccess(
      FileLifecycleReadController,
      'content',
    );
    const headers = proxyResponseHeaders(
      { file_name: 'report.bin', mime_type: '' },
      null,
      12,
    );
    expect(published.binary).toBe(true);
    expect(published.produces).toEqual([headers['Content-Type']]);
  });
});
