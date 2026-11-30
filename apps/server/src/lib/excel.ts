import ExcelJS, { type Column } from 'exceljs';
import type { FastifyReply } from 'fastify';

type CellValue = string | number | Date | null;

export async function sendExcel(
  reply: FastifyReply,
  options: {
    sheetName: string;
    filename: string;
    fallbackFilename: string;
    columns: Array<Partial<Column> & { key: string; header: string }>;
    rows: Array<Record<string, CellValue>>;
    dateColumns?: string[];
    dateTimeColumns?: string[];
    amountColumns?: string[];
  },
): Promise<FastifyReply> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = '甘肃成兴信息科技有限公司';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(options.sheetName, { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = options.columns;
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } };
  sheet.getRow(1).height = 24;
  sheet.addRows(options.rows);
  for (const key of options.dateColumns ?? []) sheet.getColumn(key).numFmt = 'yyyy-mm-dd';
  for (const key of options.dateTimeColumns ?? []) sheet.getColumn(key).numFmt = 'yyyy-mm-dd hh:mm';
  for (const key of options.amountColumns ?? []) sheet.getColumn(key).numFmt = '#,##0.00';

  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  reply.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  reply.header('Content-Length', buffer.length);
  reply.header('Content-Disposition', `attachment; filename="${options.fallbackFilename}"; filename*=UTF-8''${encodeURIComponent(options.filename)}`);
  return reply.send(buffer);
}
