/**
 * Feature 41 FR-010.b (BP-STATEMENT-VIEW-001): account statements on their own
 * screen. Its only reads are the two school-grant statement routes; the report
 * exports on the Finance Reports page are not offered here.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { StatementDialog } from '@/components/finance/StatementDialog';
import { useStatementGeneration } from '@/hooks/useFinanceExport';

export default function StatementsPage() {
  const statement = useStatementGeneration();
  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3 }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        Account statements
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Choose a student to see the invoices, payments and balance on their account.
      </Typography>
      <Button
        variant="contained"
        onClick={() => statement.setShowStatementDialog(true)}
        sx={{ minHeight: 48 }}
      >
        Choose a student
      </Button>
      <StatementDialog
        open={statement.showStatementDialog}
        onOpenChange={statement.setShowStatementDialog}
        students={statement.students}
        selectedStudent={statement.selectedStudent}
        onStudentChange={statement.setSelectedStudent}
        isLoadingStudents={statement.isLoadingStudents}
        studentsError={statement.studentsError}
        onRetryStudents={() => {
          void statement.refetchStudents();
        }}
        isLoadingStatement={statement.isLoadingStatement}
        statementError={statement.statementError}
        onRetryStatement={() => {
          void statement.refetchStatement();
        }}
        statementData={statement.statementData}
        isGeneratingStatement={statement.isGeneratingStatement}
        onGenerate={() => {
          void statement.handleGenerateStatementPDF(); // catches its own errors
        }}
      />
    </Box>
  );
}
