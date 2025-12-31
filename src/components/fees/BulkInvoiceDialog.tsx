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
import { useFeeProfiles } from "@/hooks/useFees";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { StudentWithProfile } from "@/types/common";

interface BulkInvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: StudentWithProfile[];
}

export function BulkInvoiceDialog({ open, onOpenChange, students }: BulkInvoiceDialogProps) {
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [termId, setTermId] = useState("");
  const [selectedFeeProfileIds, setSelectedFeeProfileIds] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState("");

  const { data: terms } = useTerms();
  const { data: feeProfiles } = useFeeProfiles();
  const bulkInvoiceMutation = useBulkGenerateInvoices();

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

  const totalAmount = feeProfiles
    ?.filter((f) => selectedFeeProfileIds.includes(f.id))
    .reduce((sum, f) => sum + Number(f.amount), 0) || 0;

  const handleSubmit = async () => {
    if (!termId || selectedStudentIds.length === 0 || selectedFeeProfileIds.length === 0 || !dueDate) {
      return;
    }

    await bulkInvoiceMutation.mutateAsync({
      studentIds: selectedStudentIds,
      termId,
      feeProfileIds: selectedFeeProfileIds,
      dueDate,
    });

    onOpenChange(false);
    setSelectedStudentIds([]);
    setSelectedFeeProfileIds([]);
    setTermId("");
    setDueDate("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DescriptionIcon className="h-5 w-5" />
            Bulk Generate Invoices
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-6 flex-1 overflow-hidden">
          {/* Left Column - Students */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Select Students ({selectedStudentIds.length})</Label>
              <Button variant="outline" size="sm" onClick={handleSelectAllStudents}>
                {selectedStudentIds.length === students.length ? "Deselect All" : "Select All"}
              </Button>
            </div>
            <ScrollArea className="h-[400px] border rounded-md p-4">
              <div className="space-y-2">
                {students.map((student) => (
                  <div
                    key={student.id}
                    className="flex items-center gap-3 p-2 hover:bg-muted rounded-md"
                  >
                    <Checkbox
                      checked={selectedStudentIds.includes(student.id)}
                      onCheckedChange={() => handleToggleStudent(student.id)}
                    />
                    <div className="flex-1">
                      <p className="font-medium text-sm">{student.profiles?.full_name}</p>
                      <p className="text-xs text-muted-foreground">{student.admission_number}</p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>

          {/* Right Column - Fee Profiles & Settings */}
          <div className="space-y-4">
            <div className="space-y-2">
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
            </div>

            <div className="space-y-2">
              <Label>Due Date</Label>
              <div className="relative">
                <CalendarTodayIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Fee Items ({selectedFeeProfileIds.length})</Label>
                <Button variant="outline" size="sm" onClick={handleSelectAllFees}>
                  {selectedFeeProfileIds.length === feeProfiles?.length ? "Deselect All" : "Select All"}
                </Button>
              </div>
              <ScrollArea className="h-[200px] border rounded-md p-4">
                <div className="space-y-2">
                  {feeProfiles?.map((profile) => (
                    <div
                      key={profile.id}
                      className="flex items-center justify-between p-2 hover:bg-muted rounded-md"
                    >
                      <div className="flex items-center gap-3 flex-1">
                        <Checkbox
                          checked={selectedFeeProfileIds.includes(profile.id)}
                          onCheckedChange={() => handleToggleFeeProfile(profile.id)}
                        />
                        <div>
                          <p className="font-medium text-sm">{profile.name}</p>
                          <p className="text-xs text-muted-foreground">{profile.description}</p>
                        </div>
                      </div>
                      <Badge variant="outline">KES {Number(profile.amount).toLocaleString()}</Badge>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>

            <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
              <div className="flex justify-between items-center">
                <span className="font-semibold">Total per Invoice:</span>
                <span className="text-2xl font-bold text-primary">
                  KES {totalAmount.toLocaleString()}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {selectedStudentIds.length} students × KES {totalAmount.toLocaleString()} = KES{" "}
                {(selectedStudentIds.length * totalAmount).toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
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
                <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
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
