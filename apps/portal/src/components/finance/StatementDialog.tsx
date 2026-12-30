import DescriptionIcon from '@mui/icons-material/Description';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { statementCurrencyLines, type StatementCurrencyRow } from '@/hooks/useFinanceExport/statement-currency';

interface Student {
  id: string;
  admission_number?: string;
  profiles?: { full_name?: string };
}

interface StatementSummary {
  // Scalars are present only for exactly one currency (FR-033); see byCurrency.
  totalInvoiced: string | null;
  totalPaid: string | null;
  totalOutstanding: string | null;
  byCurrency: StatementCurrencyRow[];
}

interface StatementData {
  invoices: unknown[];
  payments: unknown[];
  summary: StatementSummary;
}

interface StatementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: Student[] | undefined;
  selectedStudent: string;
  onStudentChange: (studentId: string) => void;
  isLoadingStudents: boolean;
  studentsError: unknown;
  onRetryStudents: () => void;
  isLoadingStatement: boolean;
  statementError: unknown;
  onRetryStatement: () => void;
  statementData: StatementData | null | undefined;
  isGeneratingStatement: boolean;
  onGenerate: () => void;
  /** Where the chosen learner leads; supplied by the screen. */
  studentAction?: ReactNode;
}

export function StatementDialog({
  open,
  onOpenChange,
  students,
  selectedStudent,
  onStudentChange,
  isLoadingStudents,
  studentsError,
  onRetryStudents,
  isLoadingStatement,
  statementError,
  onRetryStatement,
  statementData,
  isGeneratingStatement,
  onGenerate,
  studentAction,
}: StatementDialogProps) {
  // Totals are shown per currency, each in its own unit. Currencies are never
  // summed or converted (FR-033), so there is no single scalar to name here.
  const currencyLines = statementCurrencyLines(statementData?.summary.byCurrency);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Generate Student Account Statement</DialogTitle>
          <DialogDescription>
            Select a student to generate their account statement with invoices and payment history
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label id="student-select-label" htmlFor="student-select">Select Student</Label>
            <Select
              value={selectedStudent}
              onValueChange={onStudentChange}
              disabled={isLoadingStudents || !!studentsError}
            >
              <SelectTrigger id="student-select" aria-labelledby="student-select-label">
                <SelectValue
                  placeholder={isLoadingStudents ? 'Loading students...' : 'Choose a student'}
                />
              </SelectTrigger>
              <SelectContent>
                {students?.map((student) => (
                  <SelectItem key={student.id} value={student.id}>
                    {student.profiles?.full_name || 'Unknown'} ({student.admission_number || 'N/A'})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!!studentsError && (
              <Alert
                severity="error"
                action={
                  <Button size="sm" variant="outline" onClick={onRetryStudents}>
                    Retry students
                  </Button>
                }
              >
                <AlertTitle>Student list unavailable</AlertTitle>
                Unable to load students for statements.
              </Alert>
            )}
            {!isLoadingStudents && !studentsError && students?.length === 0 && (
              <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                No students available.
              </Box>
            )}
          </Box>

          {isLoadingStatement && selectedStudent && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                py: 2,
              }}
            >
              <LoadingSpinner />
              <Box component="span" sx={{ ml: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                Loading statement data...
              </Box>
            </Box>
          )}

          {!isLoadingStatement && !!statementError && selectedStudent && (
            <Alert
              severity="error"
              action={
                <Button size="sm" variant="outline" onClick={onRetryStatement}>
                  Retry statement
                </Button>
              }
            >
              <AlertTitle>Statement unavailable</AlertTitle>
              Unable to load this student's ledger.
            </Alert>
          )}

          {!isLoadingStatement && !statementError && statementData && selectedStudent && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ borderRadius: 1, bgcolor: 'action.hover', p: 2 }}>
                <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>
                  Account Summary
                </Box>
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 0.5,
                    fontSize: '0.875rem',
                  }}
                >
                {currencyLines.length === 0 && (
                  <Box sx={{ color: 'text.secondary' }}>No owing invoices.</Box>
                )}
                {currencyLines.map((line) => (
                  <Box
                    key={line.currency}
                    sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, pt: 1 }}
                  >
                    <Box component="span" sx={{ fontWeight: 500 }}>
                      {line.currency}
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Total Invoiced:</span>
                      <strong>{line.invoiced}</strong>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Total Paid:</span>
                      <strong>{line.paid}</strong>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Outstanding:</span>
                      <Box
                        component="strong"
                        sx={{ color: line.outstandingIsOwed ? 'error.main' : 'inherit' }}
                      >
                        {line.outstanding}
                      </Box>
                    </Box>
                  </Box>
                ))}
                </Box>
              </Box>
              <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                <p>
                  {statementData.invoices.length} invoice
                  {statementData.invoices.length !== 1 ? 's' : ''} • {statementData.payments.length}{' '}
                  payment
                  {statementData.payments.length !== 1 ? 's' : ''}
                </p>
              </Box>
            </Box>
          )}
        </Box>
        <DialogFooter>
          {studentAction}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onGenerate}
            disabled={
              isGeneratingStatement || !selectedStudent || isLoadingStatement || !statementData
            }
          >
            {isGeneratingStatement ? (
              <>
                <LoadingSpinner sx={{ mr: 1, height: 16, width: 16 }} />
                Generating...
              </>
            ) : (
              <>
                <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Generate Statement
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
