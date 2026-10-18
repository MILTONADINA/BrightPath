import DescriptionIcon from '@mui/icons-material/Description';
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
import { formatFeeAggregate } from '@/lib/fee-currency';
import { resolveStatementSummaryCurrency } from '@/hooks/useFinanceExport/statement-currency';

interface Student {
  id: string;
  admission_number?: string;
  profiles?: { full_name?: string };
}

interface StatementSummary {
  totalInvoiced: string;
  totalPaid: string;
  totalOutstanding: string;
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
}: StatementDialogProps) {
  // The summary carries no currency and the server applies no currency
  // predicate, so the unit is derived from the ledger rows — exactly as the
  // downloadable statement built from this same payload does. A hard-coded
  // "KES" here made the dialog state a unit its own document refuses to state.
  const summaryCurrency = statementData
    ? resolveStatementSummaryCurrency(
        statementData.invoices as Array<{ status: string }>,
        statementData.summary
      )
    : ({ kind: 'unavailable' } as const);
  const summaryMoney = (amount: string) => formatFeeAggregate(amount, summaryCurrency);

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
            <Label htmlFor="student-select">Select Student</Label>
            <Select
              value={selectedStudent}
              onValueChange={onStudentChange}
              disabled={isLoadingStudents || !!studentsError}
            >
              <SelectTrigger id="student-select">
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
            {studentsError && (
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

          {!isLoadingStatement && statementError && selectedStudent && (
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
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Total Invoiced:</span>
                    <strong>{summaryMoney(statementData.summary.totalInvoiced)}</strong>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Total Paid:</span>
                    <strong>{summaryMoney(statementData.summary.totalPaid)}</strong>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Outstanding:</span>
                    <Box
                      component="strong"
                      sx={{
                        color:
                          statementData.summary.totalOutstanding > 0
                            ? 'error.main'
                            : 'inherit',
                      }}
                    >
                      {summaryMoney(statementData.summary.totalOutstanding)}
                    </Box>
                  </Box>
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
