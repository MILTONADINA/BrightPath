import { Blob as NodeBlob } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

import JSZip from 'jszip';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { exportTemplateToExcel, readExcelFile } from '@/lib/excel-utils';
import { validateFile } from '@/lib/input-sanitization';

const root = path.resolve(process.cwd(), '../..');
const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const leaders = ['=1+1', '+1+1', '-1+1', '@SUM(A1)', '\t=1', '\r=1'];
// XML 1.0 EOL normalization changes CR to LF, never the leading apostrophe.
const safeRows = leaders.map((value, Count) => ({ Name: `'${value.replace(/\r/g, '\n')}`, Count }));

function workbookFile(bytes: Uint8Array): File {
  const buffer = Uint8Array.from(bytes).buffer;
  const file = new File([buffer], 'consumer.xlsx', { type: mime });
  // jsdom's File lacks arrayBuffer; supply the real bytes at that browser API seam.
  Object.defineProperty(file, 'arrayBuffer', { value: async () => buffer });
  return file;
}

async function exportBytes(rows: Record<string, unknown>[]): Promise<Uint8Array> {
  let captured: NodeBlob | undefined;
  vi.stubGlobal('Blob', NodeBlob);
  vi.stubGlobal('URL', {
    createObjectURL: (blob: NodeBlob) => {
      captured = blob;
      return 'blob:consumer-proof';
    },
    revokeObjectURL: vi.fn(),
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await exportTemplateToExcel(rows, 'consumer', 'Consumer proof');
  expect(captured).toBeInstanceOf(NodeBlob);
  if (!captured) throw new Error('Export did not produce a workbook');
  return new Uint8Array(await captured.arrayBuffer());
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('ExcelJS real application consumer proofs (INV-SEC-067)', () => {
  it('round-trips the portal export through its import with formula leaders intact as text', async () => {
    const bytes = await exportBytes(leaders.map((Name, Count) => ({ Name, Count })));
    const result = await readExcelFile(workbookFile(bytes));
    expect(result.sheetNames).toEqual(['Consumer proof']);
    expect(result.data).toEqual(safeRows);
  });

  it('imports 20001 rows exported by the real backend, including neutralized formula leaders', async () => {
    const backend = path.join(root, 'backend');
    const backendRequire = createRequire(path.join(backend, 'package.json'));
    const producer = spawnSync(
      process.execPath,
      [
        '-r',
        backendRequire.resolve('ts-node/register/transpile-only'),
        '-e',
        `
        const { ExportFormatsService } = require('./src/export/export-formats.service');
        const leaders = ${JSON.stringify(leaders)};
        const rows = Array.from({ length: 20001 }, (_, Count) => ({
          Name: Count < leaders.length ? leaders[Count] : 'Learner ' + Count, Count,
        }));
        new ExportFormatsService().exportToExcel(rows, [
          { header: 'Name', key: 'Name' }, { header: 'Count', key: 'Count' },
        ], 'Backend proof').then(bytes => process.stdout.write(bytes)).catch(error => {
          console.error(error); process.exitCode = 1;
        });
      `,
      ],
      {
        cwd: backend,
        env: { ...process.env, TS_NODE_PROJECT: path.join(backend, 'tsconfig.build.json') },
        maxBuffer: 16 * 1024 * 1024,
        timeout: 60000,
      }
    );
    expect(producer.error).toBeUndefined();
    expect(producer.status, producer.stderr.toString()).toBe(0);
    const zip = await JSZip.loadAsync(producer.stdout);
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml')?.async('string');
    expect(sheetXml?.length).toBeGreaterThan(16 * 1024);
    const result = await readExcelFile(workbookFile(producer.stdout));
    expect(result.sheetNames).toEqual(['Backend proof']);
    expect(result.data).toHaveLength(20001);
    expect(result.data.slice(0, leaders.length)).toEqual(safeRows);
    expect(result.data[result.data.length - 1]).toEqual({ Name: 'Learner 20000', Count: 20000 });
  }, 90000);

  it('handles raw ../ archive entry names in memory without any filesystem write', async () => {
    const bytes = await exportBytes([{ Name: '=1+1', Count: 7 }]);
    const zip = await JSZip.loadAsync(bytes);
    zip.file('../dest-evil/escaped.txt', 'must never reach disk', { createFolders: false });
    zip.file('xl/../../outside.txt', 'must never reach disk', { createFolders: false });
    const malicious = await zip.generateAsync({ type: 'uint8array' });
    expect(Buffer.from(malicious).includes(Buffer.from('../dest-evil/escaped.txt'))).toBe(true);
    const writers = [
      vi.spyOn(fs, 'createWriteStream'),
      vi.spyOn(fs, 'writeFileSync'),
      vi.spyOn(fs, 'writeFile'),
      vi.spyOn(fs, 'openSync'),
      vi.spyOn(fsPromises, 'writeFile'),
      vi.spyOn(fsPromises, 'open'),
    ];
    const result = await readExcelFile(workbookFile(malicious));
    expect(result.data).toEqual([{ Name: "'=1+1", Count: 7 }]);
    for (const writer of writers) expect(writer).not.toHaveBeenCalled();
  });

  it('rejects a truncated XLSX rather than returning partial data', async () => {
    const bytes = await exportBytes([{ Name: 'Learner', Count: 1 }]);
    await expect(readExcelFile(workbookFile(bytes.slice(0, 100)))).rejects.toThrow();
  });

  it('preserves the import upload compressed-size bound, not an inflated-size guarantee', () => {
    const limit = 10 * 1024 * 1024;
    const options = { maxSize: limit, allowedTypes: [mime] };
    const atLimit = workbookFile(new Uint8Array(limit));
    const aboveLimit = workbookFile(new Uint8Array(limit + 1));
    expect(validateFile(atLimit, options)).toEqual({ valid: true });
    expect(validateFile(aboveLimit, options)).toEqual({
      valid: false,
      error: 'File size must be less than 10.00MB',
    });
  });
});
