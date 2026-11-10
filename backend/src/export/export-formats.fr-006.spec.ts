import * as ExcelJS from 'exceljs';
import { ExportFormatsService } from './export-formats.service';

/**
 * FR-006 (BPB-API-COHORT-EXPORT, BP-EXPORT-GENERATE-001) formula and content
 * injection: a cell whose first character would be read as a formula or control
 * is neutralised in CSV and Excel output by the real export formats service
 * (the same service the export controllers call).
 */
describe('FR-006 formula and content injection is neutralised in exported cells', () => {
  const service = new ExportFormatsService();
  const hostile = [
    { name: '=1+1', note: '@cmd' },
    { name: '+SUM(A1)', note: '-2' },
    { name: 'Ada', note: 'plain' },
  ];

  it('FR-006 CSV output prefixes every formula trigger with an apostrophe and leaves plain cells unchanged', () => {
    const csv = service.exportToCSV(hostile, ['name', 'note']);
    const lines = csv.split('\n');

    expect(lines[1]).toBe("'=1+1,'@cmd");
    expect(lines[2]).toBe("'+SUM(A1),'-2");
    expect(lines[3]).toBe('Ada,plain');
  });

  it('FR-006 Excel output stores a neutralised text value for every formula trigger', async () => {
    const buffer = await service.exportToExcel(hostile, [
      { header: 'name', key: 'name' },
      { header: 'note', key: 'note' },
    ]);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const sheet = workbook.worksheets[0];

    expect(String(sheet.getRow(2).getCell(1).value)).toBe("'=1+1");
    expect(String(sheet.getRow(2).getCell(2).value)).toBe("'@cmd");
    expect(String(sheet.getRow(4).getCell(1).value)).toBe('Ada');
  });
});
