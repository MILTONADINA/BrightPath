import * as ExcelJS from 'exceljs';
import { ExportFormatsService } from './export-formats.service';
import { buildFinanceReportWorkbook } from '../finance/finance-report-workbook.helper';

// INV-SEC-067 / GHSA-2756-j7rr-9464: real bytes, not a mocked Workbook.
const formulaLeaders = ['=1+1', '+1+1', '-1+1', '@SUM(A1)', '\t=1', '\r=1'];

describe('ExcelJS dependency consumer compatibility', () => {
  it('round-trips exported XLSX text, numeric cells and neutralized formula leaders', async () => {
    const formats = new ExportFormatsService();
    const data = formulaLeaders.map((name, index) => ({ name, count: index }));
    const bytes = await formats.exportToExcel(
      data,
      [
        { header: 'Name', key: 'name' },
        { header: 'Count', key: 'count' },
      ],
      'Consumer proof',
    );
    const loaded = new ExcelJS.Workbook();
    await loaded.xlsx.load(bytes);
    const sheet = loaded.getWorksheet('Consumer proof');
    expect(sheet?.rowCount).toBe(formulaLeaders.length + 1);
    formulaLeaders.forEach((payload, index) => {
      const cell = sheet?.getCell(index + 2, 1);
      // XML 1.0 normalizes CR to LF; the safety apostrophe must survive it.
      expect(cell?.value).toBe(`'${payload.replace(/\r/g, '\n')}`);
      expect(cell?.type).toBe(ExcelJS.ValueType.String);
      expect(sheet?.getCell(index + 2, 2).value).toBe(index);
      expect(formats.escapeCSV(payload)).toBe(
        payload.startsWith('\r') ? `"'${payload}"` : `'${payload}`,
      );
    });
  });

  it('serializes the finance export with safe text and unchanged money/currency cells', async () => {
    const workbook = buildFinanceReportWorkbook(
      [
        {
          invoice_number: '=1+1',
          total_amount: '12.50',
          currency: 'KES',
          students: { profiles: { full_name: '@SUM(A1)' } },
        },
      ],
      [{ payment_reference: '+1+1', amount: '9.75', currency: 'UGX' }],
    );
    const loaded = new ExcelJS.Workbook();
    await loaded.xlsx.load(await workbook.xlsx.writeBuffer());
    expect(loaded.getWorksheet('Invoices')?.getCell('B2').value).toBe("'=1+1");
    expect(loaded.getWorksheet('Invoices')?.getCell('C2').value).toBe(
      "'@SUM(A1)",
    );
    expect(loaded.getWorksheet('Invoices')?.getCell('D2').value).toBe(12.5);
    expect(loaded.getWorksheet('Invoices')?.getCell('E2').value).toBe('KES');
    expect(loaded.getWorksheet('Payments')?.getCell('B2').value).toBe("'+1+1");
    expect(loaded.getWorksheet('Payments')?.getCell('D2').value).toBe(9.75);
    expect(loaded.getWorksheet('Payments')?.getCell('E2').value).toBe('UGX');
  });
});
