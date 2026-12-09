import { afterEach, describe, expect, it, vi } from 'vitest';
import Papa from 'papaparse';
import {
  createCsvBlob,
  downloadCsv,
  downloadSpreadsheet,
  downloadJSON,
  downloadBlob,
  downloadFile,
  downloadServerArtifact,
  copyCsv,
} from '@/lib/exports/portal-export';
import { blobText } from './csv-export-probe';

const hostile = [
  '=SUM(1,2)',
  '+1',
  '-1+2',
  '@SUM(1)',
  '\t=1',
  '\r=1',
  '\n=1',
  ' \t=1',
  'a,b',
  'a\r\nb',
  'a"b',
];
afterEach(() => vi.restoreAllMocks());
describe('sole portal export owner', () => {
  it.each(hostile)('encodes untrusted CSV cells at the file boundary: %j', async (value) => {
    const blob = createCsvBlob([[value]]);
    const parsed = Papa.parse<string[]>(await blobText(blob), { delimiter: ',' });
    expect(parsed.errors).toEqual([]);
    expect(parsed.data).toHaveLength(1);
    expect(parsed.data[0]).toEqual([/^[\s]*[=+\-@]|^[\t\r\n]/.test(value) ? `'${value}` : value]);
  });
  it('refuses a changed content-addressed artifact rather than exporting unsafe text', () => {
    expect(() => createCsvBlob('name\n=1+2')).toThrow('CSV artifact representation changed');
  });
  it('downloads typed cells without changing numbers into formula-leading strings', async () => {
    const date = new Date('2026-12-01T12:00:00Z');
    const makeUrl = vi.fn<(file: Blob) => string>(() => 'blob:typed');
    Object.assign(URL, { createObjectURL: makeUrl, revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    downloadCsv([[-3, '-3', date, '', null, undefined]], 'typed.csv');
    expect(click).toHaveBeenCalledTimes(1);
    expect(makeUrl).toHaveBeenCalledTimes(1);
    expect(await blobText(makeUrl.mock.calls[0][0])).toBe(`-3,'-3,${String(date)},,,`);
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:typed');
  });
  it('does not infer numeric types or rewrite formula-leading server artifacts', async () => {
    const makeUrl = vi.fn();
    Object.assign(URL, { createObjectURL: makeUrl });
    await expect(downloadServerArtifact(new Blob(['amount\n-3']), 'server.csv')).rejects.toThrow(
      'CSV artifact representation changed'
    );
    expect(makeUrl).not.toHaveBeenCalled();
  });
  it('preserves safe server bytes including BOM, quotes, CRLF and empty cells', async () => {
    const text = '\uFEFF"amount",date,empty\r\n\' -3,2026-12-01,""';
    const makeUrl = vi.fn<(file: Blob) => string>(() => 'blob:exact');
    Object.assign(URL, { createObjectURL: makeUrl, revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await downloadServerArtifact(new Blob([text]), 'server.csv');
    expect(makeUrl).toHaveBeenCalledTimes(1);
    const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result instanceof ArrayBuffer) resolve(reader.result);
        else reject(new Error('Expected artifact bytes'));
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(makeUrl.mock.calls[0][0]);
    });
    expect(Array.from(new Uint8Array(bytes))).toEqual(Array.from(new TextEncoder().encode(text)));
  });
  it('refuses prebuilt CSV files and CSV URLs at synchronous compatibility entry points', () => {
    const makeUrl = vi.fn();
    Object.assign(URL, { createObjectURL: makeUrl });
    expect(() => downloadBlob(new Blob(['name\nAda']), 'export.csv')).toThrow(
      'producer validation'
    );
    expect(() => downloadFile('data:' + 'text/csv,name\nAda', 'export.csv')).toThrow(
      'producer validation'
    );
    expect(makeUrl).not.toHaveBeenCalled();
  });
  it('revalidates imported server CSV bytes and refuses unsafe artifacts before saving', async () => {
    const makeUrl = vi.fn<(file: Blob) => string>(() => 'blob:server');
    Object.assign(URL, { createObjectURL: makeUrl, revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await downloadServerArtifact(new Blob(['name\nAda']), 'export.csv');
    expect(makeUrl).toHaveBeenCalledTimes(1);
    expect(await blobText(makeUrl.mock.calls[0][0])).toBe('name\nAda');
    await expect(downloadServerArtifact(new Blob(['name\n=1+2']), 'export.csv')).rejects.toThrow(
      'CSV artifact representation changed'
    );
    expect(makeUrl).toHaveBeenCalledTimes(1);
  });
  it('clipboard CSV uses the same producer and formula policy', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    try {
      await copyCsv([['=1+2', 'one,two']]);
      expect(writeText).toHaveBeenCalledExactlyOnceWith('\'=1+2,"one,two"');
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('never rewrites malformed UTF-8 server bytes into a different CSV artifact', async () => {
    await expect(
      downloadServerArtifact(new Blob([new Uint8Array([0xc3, 0x28])]), 'export.csv')
    ).rejects.toThrow(TypeError);
  });
  it('cannot route JSON or spreadsheet bytes through a CSV filename', () => {
    const makeUrl = vi.fn(() => 'blob:wrong-format');
    Object.assign(URL, { createObjectURL: makeUrl });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(() => downloadJSON('=1+2', 'export.csv')).toThrow('producer validation');
    expect(() => downloadSpreadsheet(new Uint8Array([1]), 'export.csv')).toThrow(
      'producer validation'
    );
    expect(makeUrl).not.toHaveBeenCalled();
  });
  it('keeps spreadsheet, JSON and CSV downloads separate and releases object URLs', () => {
    const saved: unknown[] = [];
    Object.assign(URL, {
      createObjectURL: vi.fn((value: unknown) => {
        saved.push(value);
        return 'blob:export';
      }),
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    downloadCsv([['cell']], 'safe.csv');
    downloadSpreadsheet(new Uint8Array([1, 2]), 'safe.xlsx');
    downloadJSON({ name: 'Ada' }, 'safe.json');
    expect(saved).toHaveLength(3);
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(3);
  });
});
