import { buildCsv } from '@/lib/csv/serializeCsv';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { downloadFile, downloadBlob, downloadText, downloadJSON } from '@/lib/utils/download';

const mockClick = vi.fn();
const mockLink = {
  href: '',
  download: '',
  click: mockClick,
};

const mockCreateObjectURL = vi.fn(() => 'blob:test-url');
const mockRevokeObjectURL = vi.fn();

beforeEach(() => {
  vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    if (tag === 'a') return mockLink as unknown as HTMLAnchorElement;
    return document.createElement(tag);
  });
  vi.spyOn(document.body, 'appendChild').mockImplementation(vi.fn());
  vi.spyOn(document.body, 'removeChild').mockImplementation(vi.fn());
  vi.stubGlobal('URL', {
    createObjectURL: mockCreateObjectURL,
    revokeObjectURL: mockRevokeObjectURL,
  });
  vi.clearAllMocks();
  mockCreateObjectURL.mockReturnValue('blob:test-url');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('downloadFile()', () => {
  it('sets href and download on the anchor element', () => {
    downloadFile('https://example.com/file.pdf', 'file.pdf');
    expect(mockLink.href).toBe('https://example.com/file.pdf');
    expect(mockLink.download).toBe('file.pdf');
  });

  it('clicks the link to trigger download', () => {
    downloadFile('https://example.com/file.pdf', 'file.pdf');
    expect(mockClick).toHaveBeenCalledOnce();
  });

  it('appends and then removes the link', () => {
    downloadFile('https://example.com/test.txt', 'test.txt');
    expect(document.body.appendChild).toHaveBeenCalled();
    expect(document.body.removeChild).toHaveBeenCalled();
  });
});

describe('downloadBlob()', () => {
  it('creates an object URL from blob', () => {
    const blob = new Blob(['hello'], { type: 'text/plain' });
    downloadBlob(blob, 'hello.txt');
    expect(mockCreateObjectURL).toHaveBeenCalledWith(blob);
  });

  it('revokes the object URL after download', () => {
    const blob = new Blob(['data']);
    downloadBlob(blob, 'data.bin');
    expect(mockRevokeObjectURL).toHaveBeenCalledWith('blob:test-url');
  });

  it('triggers a click via downloadFile', () => {
    const blob = new Blob(['content']);
    downloadBlob(blob, 'content.txt');
    expect(mockClick).toHaveBeenCalled();
  });
});

describe('downloadText()', () => {
  it('triggers download for plain text', () => {
    downloadText('hello world', 'hello.txt');
    expect(mockClick).toHaveBeenCalled();
  });

  it('triggers download with custom MIME type', () => {
    downloadText(
      buildCsv(
        [
          ['col1', 'col2'],
          ['val1', 'val2'],
        ],
        { lineEnding: '\n' }
      ),
      'data.csv',
      'text/csv'
    );
    expect(mockCreateObjectURL).toHaveBeenCalled();
  });

  it('sets the download filename on the link', () => {
    downloadText('content', 'myfile.txt');
    expect(mockLink.download).toBe('myfile.txt');
  });
});

describe('downloadJSON()', () => {
  it('triggers download for an object', () => {
    downloadJSON({ name: 'Alice', age: 30 }, 'user.json');
    expect(mockClick).toHaveBeenCalled();
  });

  it('sets the correct filename', () => {
    downloadJSON({ key: 'value' }, 'config.json');
    expect(mockLink.download).toBe('config.json');
  });

  it('creates a blob URL for the JSON content', () => {
    downloadJSON({ a: 1 }, 'compact.json', false);
    expect(mockCreateObjectURL).toHaveBeenCalled();
  });

  it('revokes object URL after download', () => {
    downloadJSON({ x: 1 }, 'test.json');
    expect(mockRevokeObjectURL).toHaveBeenCalledWith('blob:test-url');
  });
});
