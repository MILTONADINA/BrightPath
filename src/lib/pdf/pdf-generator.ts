/**
 * PDF Generation Service
 * 
 * Generates PDFs for:
 * - Report cards
 * - Transcripts  
 * - Invoices
 * - Timetables
 * - Attendance reports
 */

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';

interface TranscriptCourse {
    code: string;
    name: string;
    credits: number;
    grade: string;
    points: number;
}

interface InvoiceItem {
    description: string;
    quantity?: number;
    unit_price: number;
    total_amount: number;
}

export class PDFGenerator {
    private doc: jsPDF;

    constructor() {
        this.doc = new jsPDF();
    }

    /**
     * Generate report card PDF
     */
    async generateReportCard(studentId: string, termId: string): Promise<Blob> {
        // Fetch data
        const { data: student } = await supabase
            .from('students')
            .select('*, organizations(*)')
            .eq('id', studentId)
            .single();

        const { data: grades } = await supabase
            .from('grades')
            .select('*, subjects(name), assessments(name, type)')
            .eq('student_id', studentId)
            .eq('term_id', termId);

        const { data: term } = await supabase
            .from('terms')
            .select('*, academic_years(name)')
            .eq('id', termId)
            .single();

        // Reset document
        this.doc = new jsPDF();

        // Add school header
        this.addHeader(student.organizations.name, 'STUDENT REPORT CARD');

        // Student details
        this.doc.setFontSize(12);
        this.doc.text(`Student Name: ${student.full_name}`, 20, 60);
        this.doc.text(`Admission No: ${student.admission_number}`, 20, 70);
        this.doc.text(`Class: ${student.current_class || 'N/A'}`, 120, 60);
        this.doc.text(`Term: ${term.name} - ${term.academic_years.name}`, 120, 70);

        // Grades table
        const gradesData = grades?.map(g => [
            g.subjects.name,
            g.assessments.name,
            g.score?.toString() || '',
            g.letter_grade || '',
            g.points?.toString() || '',
            g.remarks || ''
        ]) || [];

        autoTable(this.doc, {
            startY: 85,
            head: [['Subject', 'Assessment', 'Score', 'Grade', 'Points', 'Remarks']],
            body: gradesData,
            theme: 'striped',
            headStyles: { fillColor: [41, 128, 185] },
        });

        // Calculate statistics
        const totalScore = grades?.reduce((sum, g) => sum + (g.score || 0), 0) || 0;
        const avgScore = grades && grades.length > 0 ? totalScore / grades.length : 0;
        const totalPoints = grades?.reduce((sum, g) => sum + (g.points || 0), 0) || 0;

        const finalY = (this.doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 85;

        // Summary
        this.doc.setFontSize(11);
        this.doc.text(`Total Subjects: ${grades?.length || 0}`, 20, finalY + 15);
        this.doc.text(`Average Score: ${avgScore.toFixed(2)}%`, 20, finalY + 25);
        this.doc.text(`Total Points: ${totalPoints}`, 20, finalY + 35);

        // Teacher's remarks
        this.doc.text('Class Teacher\'s Remarks:', 20, finalY + 50);
        this.doc.setFontSize(10);
        this.doc.text('_'.repeat(80), 20, finalY + 60);

        // Principal's remarks
        this.doc.setFontSize(11);
        this.doc.text('Principal\'s Remarks:', 20, finalY + 75);
        this.doc.setFontSize(10);
        this.doc.text('_'.repeat(80), 20, finalY + 85);

        // Footer
        this.addFooter();

        return this.doc.output('blob');
    }

    /**
     * Generate transcript PDF
     */
    async generateTranscript(studentId: string): Promise<Blob> {
        const { data: student } = await supabase
            .from('students')
            .select('*, organizations(*)')
            .eq('id', studentId)
            .single();

        const { data: enrollments } = await supabase
            .from('student_program_enrollments')
            .select('*, programs(name), transcripts(*)')
            .eq('student_id', studentId);

        this.doc = new jsPDF();

        // Header
        this.addHeader(student.organizations.name, 'OFFICIAL TRANSCRIPT');

        // Student info
        this.doc.setFontSize(12);
        this.doc.text(`Student Name: ${student.full_name}`, 20, 60);
        this.doc.text(`Student ID: ${student.admission_number}`, 20, 70);
        this.doc.text(`Program: ${enrollments?.[0]?.programs.name || 'N/A'}`, 20, 80);

        let yPos = 95;

        // For each semester/term
        const transcript = enrollments?.[0]?.transcripts?.[0];
        if (transcript) {
            this.doc.text(`Cumulative GPA: ${transcript.cumulative_gpa?.toFixed(2) || 'N/A'}`, 20, yPos);
            yPos += 15;

            // Course grades table
            const courseData = (transcript.courses as TranscriptCourse[] | undefined)?.map((c) => [
                c.code,
                c.name,
                c.credits,
                c.grade,
                c.points
            ]) || [];

            autoTable(this.doc, {
                startY: yPos,
                head: [['Course Code', 'Course Name', 'Credits', 'Grade', 'Points']],
                body: courseData,
                theme: 'grid',
                headStyles: { fillColor: [41, 128, 185] },
            });
        }

        // Certification
        const finalY = (this.doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || yPos;
        this.doc.setFontSize(10);
        this.doc.text('This is to certify that the above is a true record of the student\'s academic performance.', 20, finalY + 20);

        // Signature lines
        this.doc.text('_'.repeat(30), 20, finalY + 40);
        this.doc.text('Registrar\'s Signature', 20, finalY + 45);

        this.doc.text('_'.repeat(30), 120, finalY + 40);
        this.doc.text('Date', 120, finalY + 45);

        this.addFooter();

        return this.doc.output('blob');
    }

    /**
     * Generate invoice PDF
     */
    async generateInvoice(invoiceId: string): Promise<Blob> {
        const { data: invoice } = await supabase
            .from('invoices')
            .select('*, students(*), organizations(*), invoice_items(*)')
            .eq('id', invoiceId)
            .single();

        if (!invoice) throw new Error('Invoice not found');

        this.doc = new jsPDF();

        // Header
        this.addHeader(invoice.organizations.name, 'INVOICE');

        // Invoice details
        this.doc.setFontSize(11);
        this.doc.text(`Invoice No: ${invoice.invoice_number}`, 140, 60);
        this.doc.text(`Date: ${format(new Date(invoice.issue_date), 'dd/MM/yyyy')}`, 140, 70);
        this.doc.text(`Due Date: ${format(new Date(invoice.due_date), 'dd/MM/yyyy')}`, 140, 80);

        // Bill to
        this.doc.setFontSize(12);
        this.doc.text('Bill To:', 20, 60);
        this.doc.setFontSize(10);
        this.doc.text(invoice.students.full_name, 20, 70);
        this.doc.text(`Adm No: ${invoice.students.admission_number}`, 20, 77);

        // Line items table
        const items = (invoice.invoice_items as InvoiceItem[]).map((item) => [
            item.description,
            item.quantity?.toString() || '1',
            `${invoice.currency} ${item.unit_price.toFixed(2)}`,
            `${invoice.currency} ${item.total_amount.toFixed(2)}`
        ]);

        autoTable(this.doc, {
            startY: 95,
            head: [['Description', 'Qty', 'Unit Price', 'Amount']],
            body: items,
            theme: 'striped',
            headStyles: { fillColor: [41, 128, 185] },
        });

        const finalY = (this.doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 95;

        // Totals
        this.doc.setFontSize(11);
        this.doc.text(`Subtotal:`, 140, finalY + 15);
        this.doc.text(`${invoice.currency} ${invoice.total_amount.toFixed(2)}`, 170, finalY + 15);

        if (invoice.discount_amount > 0) {
            this.doc.text(`Discount:`, 140, finalY + 25);
            this.doc.text(`${invoice.currency} ${invoice.discount_amount.toFixed(2)}`, 170, finalY + 25);
        }

        this.doc.setFont(undefined, 'bold');
        this.doc.text(`Total:`, 140, finalY + 35);
        this.doc.text(`${invoice.currency} ${invoice.final_amount.toFixed(2)}`, 170, finalY + 35);

        // Payment instructions
        this.doc.setFont(undefined, 'normal');
        this.doc.setFontSize(9);
        this.doc.text('Payment Methods: M-Pesa, Bank Transfer, Cash', 20, finalY + 55);
        this.doc.text(`M-Pesa Paybill: [School Paybill Number]`, 20, finalY + 62);

        this.addFooter();

        return this.doc.output('blob');
    }

    /**
     * Generate timetable PDF
     */
    async generateTimetable(classId: string, orientation: 'portrait' | 'landscape' = 'landscape'): Promise<Blob> {
        this.doc = new jsPDF({ orientation });

        const { data: classData } = await supabase
            .from('classes')
            .select('*, organizations(*)')
            .eq('id', classId)
            .single();

        const { data: entries } = await supabase
            .from('timetable_entries')
            .select('*, subjects(name), staff(full_name)')
            .eq('class_id', classId)
            .order('day_of_week', { ascending: true })
            .order('start_time', { ascending: true });

        // Header
        this.addHeader(classData.organizations.name, `TIMETABLE - ${classData.name}`);

        // Group by day
        const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
        const timetableData: (string | number)[][] = [];

        days.forEach(day => {
            const dayEntries = entries?.filter(e => e.day_of_week === day.toLowerCase()) || [];

            dayEntries.forEach(entry => {
                timetableData.push([
                    day,
                    entry.period_number,
                    `${entry.start_time} - ${entry.end_time}`,
                    entry.subjects?.name || '',
                    entry.staff?.full_name || ''
                ]);
            });
        });

        autoTable(this.doc, {
            startY: 60,
            head: [['Day', 'Period', 'Time', 'Subject', 'Teacher']],
            body: timetableData,
            theme: 'grid',
            headStyles: { fillColor: [41, 128, 185] },
        });

        this.addFooter();

        return this.doc.output('blob');
    }

    /**
     * Add header to PDF
     */
    private addHeader(schoolName: string, title: string): void {
        this.doc.setFontSize(18);
        this.doc.setFont(undefined, 'bold');
        this.doc.text(schoolName, this.doc.internal.pageSize.width / 2, 20, { align: 'center' });

        this.doc.setFontSize(14);
        this.doc.text(title, this.doc.internal.pageSize.width / 2, 30, { align: 'center' });

        this.doc.setFont(undefined, 'normal');
        this.doc.setLineWidth(0.5);
        this.doc.line(20, 35, this.doc.internal.pageSize.width - 20, 35);
    }

    /**
     * Add footer to PDF
     */
    private addFooter(): void {
        const pageCount = this.doc.getNumberOfPages();

        for (let i = 1; i <= pageCount; i++) {
            this.doc.setPage(i);
            this.doc.setFontSize(8);
            this.doc.text(
                `Page ${i} of ${pageCount}`,
                this.doc.internal.pageSize.width / 2,
                this.doc.internal.pageSize.height - 10,
                { align: 'center' }
            );

            this.doc.text(
                `Generated on ${format(new Date(), 'dd/MM/yyyy HH:mm')}`,
                20,
                this.doc.internal.pageSize.height - 10
            );
        }
    }
}

// Export singleton
export const pdfGenerator = new PDFGenerator();
