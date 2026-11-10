import { CLIENT_ROW_EXPORT_ADMITTED } from '@/lib/release/clientRowExport';
import { useState } from 'react';
import Box from '@mui/material/Box';
import DownloadIcon from '@mui/icons-material/Download';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { exportInvoices } from '@/lib/exportUtils';
import { toast } from 'sonner';
import { z } from 'zod';
import { InvoiceExportFilters } from './InvoiceExportFilters';
import { fetchInvoiceRows } from '@/lib/api/financial/invoice-list-pages';
import { localDateLabel } from '@/lib/db-calendar-date';
import { fetchAllWindowedRows } from '@/lib/api/pagination';

const exportSchema = z
  .object({
    startDate: z.date().optional(),
    endDate: z.date().optional(),
    classId: z.string().optional(),
    termId: z.string().optional(),
    status: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.startDate <= data.endDate;
      }
      return true;
    },
    {
      message: 'Start date must be before or equal to end date',
      path: ['endDate'],
    }
  );

interface InvoiceExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type InvoiceExportRow = Record<string, unknown> & {
  invoice_items?: unknown[];
};

export function InvoiceExportDialog({ open, onOpenChange }: InvoiceExportDialogProps) {
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedTerm, setSelectedTerm] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [includeItems, setIncludeItems] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Fetch classes for filter
  const { data: classes } = useQuery({
    queryKey: ['classes-for-filter'],
    queryFn: async () => {
      const response = await backendApi.get('/exams/completeness/class-sections');
      return response.data || [];
    },
  });

  // Fetch terms for filter
  const { data: terms } = useQuery({
    queryKey: ['terms-for-filter'],
    queryFn: async () => {
      const response = await backendApi.get('/academic/terms');
      return response.data?.data || [];
    },
  });

  const handleExport = async () => {
    if (!CLIENT_ROW_EXPORT_ADMITTED) return;
    setValidationError(null);
    setIsExporting(true);

    try {
      // Validate inputs
      const validated = exportSchema.parse({
        startDate,
        endDate,
        classId: selectedClass !== 'all' ? selectedClass : undefined,
        termId: selectedTerm !== 'all' ? selectedTerm : undefined,
        status: selectedStatus !== 'all' ? selectedStatus : undefined,
      });

      // Fetch invoices via API
      const invoices = await fetchInvoiceRows({
        start_date: localDateLabel(validated.startDate) ?? undefined,
        end_date: localDateLabel(validated.endDate) ?? undefined,
        status: validated.status,
        term_id: validated.termId,
      });

      if (!invoices || invoices.length === 0) {
        toast.error('No invoices found with the selected filters');
        setIsExporting(false);
        return;
      }

      // Filter by class if selected
      let filteredInvoices = invoices;
      if (validated.classId) {
        // The route is page-windowed (max 100): read every page, or a class
        // over 100 students yields an invoice filter that is silently too small.
        const enrollments = await fetchAllWindowedRows<{ student_id: string }>((page, limit) =>
          backendApi.get('/student-enrollments', {
            params: { class_section_id: validated.classId, page, limit },
          })
        );

        const studentIds = new Set(enrollments.map((e: { student_id: string }) => e.student_id));
        filteredInvoices = invoices.filter(
          (inv: { student_id?: string }) => inv.student_id && studentIds.has(inv.student_id)
        );
      }

      if (filteredInvoices.length === 0) {
        toast.error('No invoices found with the selected filters');
        setIsExporting(false);
        return;
      }

      // Format data based on options
      const exportData = filteredInvoices.map((inv) => {
        const baseData = { ...inv } as InvoiceExportRow;

        if (!includeItems) {
          baseData.invoice_items = [];
        }

        return baseData;
      });

      await exportInvoices(exportData);
      toast.success(`Exported ${filteredInvoices.length} invoice(s)`);
      onOpenChange(false);

      // Reset filters
      setStartDate(undefined);
      setEndDate(undefined);
      setSelectedClass('all');
      setSelectedTerm('all');
      setSelectedStatus('all');
    } catch (error) {
      if (error instanceof z.ZodError) {
        const message = error.issues[0]?.message ?? "Invalid export request";
        setValidationError(message);
        toast.error(message);
      } else {
        toast.error('Failed to export invoices');
      }
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Export Invoices</DialogTitle>
          <DialogDescription>
            Select filters to customize your invoice export. Leave filters as "All" to export
            everything.
          </DialogDescription>
        </DialogHeader>

        <InvoiceExportFilters
          startDate={startDate}
          setStartDate={setStartDate}
          endDate={endDate}
          setEndDate={setEndDate}
          selectedClass={selectedClass}
          setSelectedClass={setSelectedClass}
          selectedTerm={selectedTerm}
          setSelectedTerm={setSelectedTerm}
          selectedStatus={selectedStatus}
          setSelectedStatus={setSelectedStatus}
          includeItems={includeItems}
          setIncludeItems={setIncludeItems}
          classes={classes}
          terms={terms}
          validationError={validationError}
        />

        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => { void handleExport(); }} disabled={isExporting}>
            <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            {isExporting ? 'Exporting...' : 'Export'}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
