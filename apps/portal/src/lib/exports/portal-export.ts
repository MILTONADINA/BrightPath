import { buildCsv, parseCsvArtifact, type CsvOptions } from '@/lib/csv/serializeCsv';

export type ExportFile = Blob;
type CsvInput = string | ReadonlyArray<ReadonlyArray<unknown>>;
const csvFiles = new WeakSet<Blob>();
const spreadsheetMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export function canSaveFile(): boolean {
  return typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function';
}

/** Only cells or a byte-exact, revalidated server artifact may enter the CSV sink. */
export function createCsvBlob(input: CsvInput, options: CsvOptions = {}, mime = 'text/csv'): Blob {
  const content = buildCsv(typeof input === 'string' ? parseCsvArtifact(input) : input, options);
  const file = new Blob([content], { type: mime });
  csvFiles.add(file);
  return file;
}

function saveUrl(url: string, filename: string, attributes = false, csvValidated = false): void {
  if (!csvValidated && (/\.csv$/i.test(filename) || /^data:text\/csv/i.test(url)))
    throw new Error('CSV URLs require producer validation before download');
  const link = document.createElement('a');
  if (attributes) {
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
  } else {
    link.href = url;
    link.download = filename;
  }
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    document.body.removeChild(link);
  }
}

function saveOwned(file: Blob, filename: string, attributes = false): void {
  if (!csvFiles.has(file) && (/^text\/csv(?:;|$)/i.test(file.type) || /\.csv$/i.test(filename)))
    throw new Error('CSV artifacts require producer validation before download');
  const url = URL.createObjectURL(file);
  try {
    saveUrl(url, filename, attributes, csvFiles.has(file));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadCsv(
  input: CsvInput,
  filename: string,
  options: CsvOptions = {},
  attributes = false
): void {
  saveOwned(createCsvBlob(input, options, 'text/csv;charset=utf-8;'), filename, attributes);
}

export function downloadSpreadsheet(buffer: BlobPart, filename: string): void {
  saveOwned(new Blob([buffer], { type: spreadsheetMime }), filename);
}

export function createPdfUrl(file: ExportFile): string {
  if (file.type && file.type !== 'application/pdf') throw new Error('Expected a PDF artifact');
  return URL.createObjectURL(file);
}
export function createArchiveUrl(file: ExportFile): string {
  if (file.type && file.type !== 'application/zip') throw new Error('Expected a ZIP artifact');
  return URL.createObjectURL(file);
}

export function downloadJSON(data: unknown, filename: string, pretty = true): void {
  saveOwned(createJsonBlob(data, pretty), filename);
}
export function createJsonBlob(data: unknown, pretty = true): Blob {
  const text = pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
  return new Blob([text], { type: 'application/json' });
}

export function downloadHtml(text: string, filename: string, print = false): void {
  const file = new Blob([text], { type: 'text/html' });
  const url = URL.createObjectURL(file);
  try {
    saveUrl(url, filename);
    if (!print) {
      URL.revokeObjectURL(url);
      return;
    }
    // Print preview: the handle is needed to call print() on the blob document this
    // function wrote itself, so this one open cannot use noopener.
    const printWindow = window.open(url, '_blank');
    if (printWindow)
      printWindow.onload = () => {
        try {
          printWindow.print();
        } finally {
          URL.revokeObjectURL(url);
        }
      };
    else URL.revokeObjectURL(url);
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

/** Compatibility entry points still dispatch CSV through the single producer. */
export function downloadText(content: string, filename: string, mimeType = 'text/plain'): void {
  if (/^text\/csv(?:;|$)/i.test(mimeType) || /\.csv$/i.test(filename)) {
    downloadCsv(content, filename);
    return;
  }
  saveOwned(new Blob([content], { type: `${mimeType};charset=utf-8` }), filename);
}

function readText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        if (!(reader.result instanceof ArrayBuffer)) throw new Error('Invalid CSV artifact bytes');
        resolve(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(reader.result));
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

export function downloadBlob(file: Blob, filename: string): void {
  if (!csvFiles.has(file) && (/^text\/csv(?:;|$)/i.test(file.type) || /\.csv$/i.test(filename))) {
    throw new Error('CSV artifacts require producer validation before download');
  }
  saveOwned(file, filename);
}

/** An imported server artifact is revalidated before it becomes an owned CSV file. */
export async function downloadServerArtifact(file: Blob, filename: string): Promise<void> {
  if (!csvFiles.has(file) && (/^text\/csv(?:;|$)/i.test(file.type) || /\.csv$/i.test(filename))) {
    downloadCsv(await readText(file), filename);
    return;
  }
  downloadBlob(file, filename);
}

export function downloadFile(url: string, filename: string): void {
  if (/\.csv$/i.test(filename) || /^data:text\/csv/i.test(url)) {
    throw new Error('CSV URLs require producer validation before download');
  }
  saveUrl(url, filename);
}

export function copyText(text: string): Promise<void> {
  return navigator.clipboard.writeText(text);
}
export function copyCsv(rows: ReadonlyArray<ReadonlyArray<unknown>>): Promise<void> {
  const content = buildCsv(rows);
  return navigator.clipboard.writeText(content);
}
