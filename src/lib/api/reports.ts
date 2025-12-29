/**
 * Reports & Analytics Service
 * 
 * Generate various reports and analytics for the school
 */

import { supabase } from '@/integrations/supabase/client';

// Supabase query result types
interface GradeResult {
    score: number;
    students: { id: string; first_name: string; last_name: string };
    subjects: { id: string; name: string };
}

interface AttendanceResult {
    status: string;
}

interface InvoiceResult {
    total_amount: number;
    amount_paid: number;
}

interface PaymentResult {
    amount: number;
    payment_method: string;
}

export interface AcademicPerformanceReport {
    totalStudents: number;
    averageGrade: number;
    topPerformers: Array<{
        studentId: string;
        studentName: string;
        averageScore: number;
    }>;
    subjectPerformance: Record<string, {
        averageScore: number;
        passRate: number;
    }>;
}

export interface AttendanceReport {
    totalDays: number;
    presentDays: number;
    absentDays: number;
    lateDays: number;
    attendanceRate: number;
}

export interface FinancialReport {
    totalInvoiced: number;
    totalCollected: number;
    outstanding: number;
    collectionRate: number;
    byPaymentMethod: Record<string, number>;
}

/**
 * Generate academic performance report for a class
 */
export async function generateClassPerformanceReport(
    classId: string,
    termId: string
): Promise<AcademicPerformanceReport> {
    // Fetch all grades for the class in this term
    const { data: grades, error } = await supabase
        .from('grades')
        .select(`
      score,
      students (
        id,
        first_name,
        last_name
      ),
      subjects (
        id,
        name
      )
    `)
        .eq('class_id', classId)
        .eq('term_id', termId);

    if (error) throw error;

    // Calculate statistics
    const typedGrades = grades as GradeResult[];
    const totalStudents = new Set(typedGrades.map(g => g.students.id)).size;
    const averageGrade = typedGrades.reduce((sum, g) => sum + g.score, 0) / typedGrades.length;

    // Top performers
    const studentScores: Record<string, { name: string; total: number; count: number }> = {};
    typedGrades.forEach(g => {
        const sid = g.students.id;
        const name = `${g.students.first_name} ${g.students.last_name}`;
        if (!studentScores[sid]) {
            studentScores[sid] = { name, total: 0, count: 0 };
        }
        studentScores[sid].total += g.score;
        studentScores[sid].count += 1;
    });

    const topPerformers = Object.entries(studentScores)
        .map(([id, data]) => ({
            studentId: id,
            studentName: data.name,
            averageScore: data.total / data.count,
        }))
        .sort((a, b) => b.averageScore - a.averageScore)
        .slice(0, 10);

    // Subject performance
    const subjectPerformance: Record<string, { scores: number[] }> = {};
    typedGrades.forEach(g => {
        const subjectName = g.subjects.name;
        if (!subjectPerformance[subjectName]) {
            subjectPerformance[subjectName] = { scores: [] };
        }
        subjectPerformance[subjectName].scores.push(g.score);
    });

    const subjectStats = Object.fromEntries(
        Object.entries(subjectPerformance).map(([subject, data]) => [
            subject,
            {
                averageScore: data.scores.reduce((a, b) => a + b, 0) / data.scores.length,
                passRate: (data.scores.filter(s => s >= 50).length / data.scores.length) * 100,
            },
        ])
    );

    return {
        totalStudents,
        averageGrade,
        topPerformers,
        subjectPerformance: subjectStats,
    };
}

/**
 * Generate attendance report for a student
 */
export async function generateStudentAttendanceReport(
    studentId: string,
    startDate: string,
    endDate: string
): Promise<AttendanceReport> {
    const { data, error } = await supabase
        .from('attendance')
        .select('status')
        .eq('student_id', studentId)
        .gte('date', startDate)
        .lte('date', endDate);

    if (error) throw error;

    const typedData = data as AttendanceResult[];
    const totalDays = typedData.length;
    const presentDays = typedData.filter(a => a.status === 'present').length;
    const absentDays = typedData.filter(a => a.status === 'absent').length;
    const lateDays = typedData.filter(a => a.status === 'late').length;
    const attendanceRate = totalDays > 0 ? (presentDays / totalDays) * 100 : 0;

    return {
        totalDays,
        presentDays,
        absentDays,
        lateDays,
        attendanceRate,
    };
}

/**
 * Generate financial report
 */
export async function generateFinancialReport(
    organizationId: string,
    startDate: string,
    endDate: string
): Promise<FinancialReport> {
    // Get invoices
    const { data: invoices, error: invoiceError } = await supabase
        .from('invoices')
        .select('total_amount, amount_paid')
        .eq('organization_id', organizationId)
        .gte('issue_date', startDate)
        .lte('issue_date', endDate);

    if (invoiceError) throw invoiceError;

    // Get payments
    const { data: payments, error: paymentError } = await supabase
        .from('payments')
        .select('amount, payment_method')
        .gte('payment_date', startDate)
        .lte('payment_date', endDate);

    if (paymentError) throw paymentError;

    const typedInvoices = invoices as InvoiceResult[];
    const totalInvoiced = typedInvoices.reduce((sum, inv) => sum + inv.total_amount, 0);
    const totalCollected = typedInvoices.reduce((sum, inv) => sum + inv.amount_paid, 0);
    const outstanding = totalInvoiced - totalCollected;
    const collectionRate = totalInvoiced > 0 ? (totalCollected / totalInvoiced) * 100 : 0;

    // Group by payment method
    const byPaymentMethod: Record<string, number> = {};
    const typedPayments = payments as PaymentResult[];
    typedPayments.forEach(p => {
        byPaymentMethod[p.payment_method] = (byPaymentMethod[p.payment_method] || 0) + p.amount;
    });

    return {
        totalInvoiced,
        totalCollected,
        outstanding,
        collectionRate,
        byPaymentMethod,
    };
}

/**
 * Export data to CSV
 */
export function exportToCSV(data: Record<string, unknown>[], filename: string) {
    if (data.length === 0) return;

    // Get headers from first object
    const headers = Object.keys(data[0]);
    const csvContent = [
        headers.join(','),
        ...data.map(row => headers.map(h => JSON.stringify(row[h] ?? '')).join(',')),
    ].join('\n');

    // Download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
}
