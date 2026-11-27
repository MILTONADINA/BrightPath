import { useState } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useBulkGenerateInvoices } from "@/hooks/useBulkOperations";
import { useTerms } from "@/hooks/useAcademicData";
import { useFeeProfiles, useFeeStats } from "@/hooks/useFees";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Box } from "@mui/material";
import { formatFeeAggregate, resolveNamedFeeCurrency } from "@/lib/fee-currency";
import { BulkPartialResultAlert } from "@/components/shared/BulkPartialResultAlert";
import { multiplyExactMoneyByInteger, sumExactMoney } from '@/lib/exact-money';

interface BulkInvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: Array<{
    id: string;
    admission_number: string;
    first_name?: string;
    last_name?: string;
    profiles?: { full_name?: string | null } | null;
  }>;
}

function studentName(student: BulkInvoiceDialogProps['students'][number]) {
  return student.profiles?.full_name ?? (
    [student.first_name, student.last_name].filter(Boolean).join(' ') ||
    student.admission_number
  );
}

export function BulkInvoiceDialog({ open, onOpenChange, students }: BulkInvoiceDialogProps) {
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [termId, setTermId] = useState("");
  const [selectedFeeProfileIds, setSelectedFeeProfileIds] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState("");

  const { data: terms } = useTerms();
  const { data: feeProfiles } = useFeeProfiles();
  const { data: feeStats } = useFeeStats();
  const bulkInvoiceMutation = useBulkGenerateInvoices();
  // INV-MONEY-001: bulk fee amounts use the tenant ledger unit returned by /finance/stats.
  const feeCurrency = resolveNamedFeeCurrency(feeStats?.currency);

  const handleToggleStudent = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const handleToggleFeeProfile = (profileId: string) => {
    setSelectedFeeProfileIds((prev) =>
      prev.includes(profileId) ? prev.filter((id) => id !== profileId) : [...prev, profileId]
    );
  };

  const handleSelectAllStudents = () => {
    setSelectedStudentIds(selectedStudentIds.length === students.length ? [] : students.map((s) => s.id));
  };

  const handleSelectAllFees = () => {
    setSelectedFeeProfileIds(
      selectedFeeProfileIds.length === feeProfiles?.length ? [] : feeProfiles?.map((f) => f.id) || []
    );
  };

  let totalAmount: string | null = null;
  try {
    totalAmount = sumExactMoney(
      (feeProfiles ?? [])
        .filter((fee) => selectedFeeProfileIds.includes(fee.id))
        .map((fee) => fee.amount),
      'selected fee profile total',
    );
  } catch {
    // A malformed fee is not a zero-value fee. The summary stays explicitly
    // unavailable and the backend remains the authority for generation.
    totalAmount = null;
  }
  const allStudentsTotal =
    totalAmount === null
      ? null
      : multiplyExactMoneyByInteger(totalAmount, selectedStudentIds.length);

  const handleSubmit = async () => {
    const academicYearId = terms?.find((t) => t.id === termId)?.academic_year_id;
    if (!termId || !academicYearId || selectedStudentIds.length === 0 || selectedFeeProfileIds.length === 0 || !dueDate) {
      return;
    }

    let result;
    try {
      result = await bulkInvoiceMutation.mutateAsync({
        studentIds: selectedStudentIds,
        academicYearId,
        termId,
        feeStructureIds: selectedFeeProfileIds,
        dueDate,
      });
    } catch {
      // useBulkGenerateInvoices onError already shows the failure toast.
      return;
    }

    if (result.failed > 0) {
      setSelectedStudentIds(
        result.outcomes
          .filter((outcome) => outcome.status === "failed")
          .map((outcome) => outcome.requestedId),
      );
      return;
    }

    bulkInvoiceMutation.reset?.();
    onOpenChange(false);
    setSelectedStudentIds([]);
    setSelectedFeeProfileIds([]);
    setTermId("");
    setDueDate("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon sx={{ height: 20, width: 20 }} />
            Bulk Generate Invoices
          </DialogTitle>
        </DialogHeader>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 3, flex: 1, overflow: 'hidden' }}>
          {/* Left Column - Students */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label>Select Students ({selectedStudentIds.length})</Label>
              <Button variant="outline" size="sm" onClick={handleSelectAllStudents}>
                {selectedStudentIds.length === students.length ? "Deselect All" : "Select All"}
              </Button>
            </Box>
            <ScrollArea sx={{ height: '400px', border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {students.map((student) => (
                  <Box
                    key={student.id}
                    sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1, borderRadius: 1, '&:hover': { bgcolor: 'action.hover' } }}
                  >
                    <Checkbox
                      checked={selectedStudentIds.includes(student.id)}
                      onCheckedChange={() => handleToggleStudent(student.id)}
                    />
                    <Box sx={{ flex: 1 }}>
                      <Box component="p" sx={{ fontWeight: 500, fontSize: '0.875rem' }}>{studentName(student)}</Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{student.admission_number}</Box>
                    </Box>
                  </Box>
                ))}
              </Box>
            </ScrollArea>
          </Box>

          {/* Right Column - Fee Profiles & Settings */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Term</Label>
              <Select value={termId} onValueChange={setTermId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select term" />
                </SelectTrigger>
                <SelectContent>
                  {terms?.map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name} {term.is_current && "(Current)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Due Date</Label>
              <Box sx={{ position: 'relative' }}>
                <CalendarTodayIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  sx={{ pl: 5 }}
                />
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Label>Fee Items ({selectedFeeProfileIds.length})</Label>
                <Button variant="outline" size="sm" onClick={handleSelectAllFees}>
                  {selectedFeeProfileIds.length === feeProfiles?.length ? "Deselect All" : "Select All"}
                </Button>
              </Box>
              <ScrollArea sx={{ height: '200px', border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {feeProfiles?.map((profile) => (
                    <Box
                      key={profile.id}
                      sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1, borderRadius: 1, '&:hover': { bgcolor: 'action.hover' } }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1 }}>
                        <Checkbox
                          checked={selectedFeeProfileIds.includes(profile.id)}
                          onCheckedChange={() => handleToggleFeeProfile(profile.id)}
                        />
                        <div>
                          <Box component="p" sx={{ fontWeight: 500, fontSize: '0.875rem' }}>{profile.name}</Box>
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{profile.description}</Box>
                        </div>
                      </Box>
                      <Badge variant="outline">{formatFeeAggregate(profile.amount, feeCurrency)}</Badge>
                    </Box>
                  ))}
                </Box>
              </ScrollArea>
            </Box>

            <Box sx={{ border: 1, borderColor: 'primary.light', borderRadius: 2, p: 2, bgcolor: 'primary.50' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box component="span" sx={{ fontWeight: 600 }}>Total per Invoice:</Box>
                <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'primary.main' }}>
                  {formatFeeAggregate(totalAmount, feeCurrency)}
                </Box>
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
                {selectedStudentIds.length} students × {formatFeeAggregate(totalAmount, feeCurrency)} ={" "}
                {formatFeeAggregate(allStudentsTotal, feeCurrency)}
              </Box>
            </Box>
          </Box>
        </Box>

        <BulkPartialResultAlert
          outcomes={bulkInvoiceMutation.data?.outcomes}
          labelFor={(id) => {
            const student = students.find((row) => row.id === id);
            return student ? studentName(student) : id;
          }}
        />

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => { void handleSubmit(); }}
            disabled={
              selectedStudentIds.length === 0 ||
              selectedFeeProfileIds.length === 0 ||
              !termId ||
              !dueDate ||
              bulkInvoiceMutation.isPending
            }
          >
            {bulkInvoiceMutation.isPending ? (
              <>
                <CircularProgress size={16} sx={{ mr: 1 }} />
                Generating...
              </>
            ) : (
              `Generate ${selectedStudentIds.length} Invoices`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
