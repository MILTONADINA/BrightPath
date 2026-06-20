import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { addHeader, addFooter } from './layout';

/**
 * A single seating allocation entry as rendered in the exam seating grid.
 * Mirrors the view shape used by the ExamSeatingGenerator component.
 */
export interface SeatingPdfEntry {
  id: string;
  seat_number: string;
  room: string;
  row_number?: number | null;
  column_number?: number | null;
  students?: {
    first_name?: string;
    last_name?: string;
    admission_number?: string;
  };
}

/**
 * Generate an exam seating-map PDF for a single room.
 *
 * Pure client-side serialization of seating entries that are already loaded
 * in the browser — no backend round-trip required.
 */
export function generateSeatingPdf(room: string, seating: SeatingPdfEntry[]): Blob {
  const doc = new jsPDF({ orientation: 'landscape' });

  addHeader(doc, 'Exam Seating', `SEATING MAP - ${room || 'Room'}`);

  doc.setFontSize(11);
  doc.text(`Total Candidates: ${seating.length}`, 20, 50);

  // Sort by row then column so the table reads like the physical layout.
  const ordered = [...seating].sort((a, b) => {
    const rowDiff = (a.row_number ?? 0) - (b.row_number ?? 0);
    if (rowDiff !== 0) return rowDiff;
    return (a.column_number ?? 0) - (b.column_number ?? 0);
  });

  const body = ordered.map((seat) => {
    const fullName = `${seat.students?.first_name ?? ''} ${seat.students?.last_name ?? ''}`.trim();
    const position =
      seat.row_number != null && seat.column_number != null
        ? `R${seat.row_number} / C${seat.column_number}`
        : '';
    return [
      seat.seat_number,
      position,
      seat.students?.admission_number ?? '',
      fullName || '—',
    ];
  });

  autoTable(doc, {
    startY: 58,
    head: [['Seat', 'Position', 'Admission No.', 'Candidate']],
    body,
    theme: 'grid',
    headStyles: { fillColor: [41, 128, 185] },
  });

  addFooter(doc);

  return doc.output('blob');
}
