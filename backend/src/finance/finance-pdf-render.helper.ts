import PDFDocument from 'pdfkit';
import { PrismaService } from '../prisma/prisma.service';

export async function financePdfTenantId(
  prisma: PrismaService,
  userId: string,
): Promise<string | null> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  return profile?.tenant_id ?? null;
}

export function renderFinancePdf(
  write: (doc: PDFKit.PDFDocument) => void,
): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50 });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      write(doc);
      doc.end();
    } catch (error) {
      reject(
        error instanceof Error ? error : new Error('PDF generation failed'),
      );
    }
  });
}

export function financePdfDataUrl(buffer: Buffer): { url: string } {
  return {
    url: `data:application/pdf;base64,${buffer.toString('base64')}`,
  };
}
