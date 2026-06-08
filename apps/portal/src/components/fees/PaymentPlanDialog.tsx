import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { Box } from "@mui/material";

interface CreatePaymentPlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreatePaymentPlanDialog({
  open,
  onOpenChange,
}: CreatePaymentPlanDialogProps) {
  const [installments, setInstallments] = useState([
    { amount: "", dueDate: undefined as Date | undefined, id: crypto.randomUUID() },
  ]);

  const addInstallment = () => {
    setInstallments([...installments, { amount: "", dueDate: undefined, id: crypto.randomUUID() }]);
  };

  const removeInstallment = (index: number) => {
    setInstallments(installments.filter((_, i) => i !== index));
  };

  const updateInstallment = (index: number, field: string, value: string | Date | undefined) => {
    const updated = [...installments];
    updated[index] = { ...updated[index], [field]: value };
    setInstallments(updated);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Create Payment Plan</DialogTitle>
          <DialogDescription>
            Set up an installment payment plan for a student
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="student">Student</Label>
              <Select>
                <SelectTrigger id="student">
                  <SelectValue placeholder="Select student" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">John Kamau - 2024/001</SelectItem>
                  <SelectItem value="2">Sarah Wanjiku - 2024/002</SelectItem>
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="total">Total Amount (KES)</Label>
              <Input id="total" type="number" placeholder="150000" />
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label>Installments</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addInstallment}
              >
                <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Add Installment
              </Button>
            </Box>

            {installments.map((installment, index) => (
              <Box key={installment.id} sx={{ display: 'flex', alignItems: 'flex-end', gap: 1, p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Installment {index + 1} Amount (KES)</Label>
                  <Input
                    type="number"
                    placeholder="50000"
                    value={installment.amount}
                    onChange={(e) =>
                      updateInstallment(index, "amount", e.target.value)
                    }
                  />
                </Box>

                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Due Date</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                      >
                        <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                        {installment.dueDate ? (
                          format(installment.dueDate, "PPP")
                        ) : (
                          <span>Pick a date</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent sx={{ width: 'auto', p: 0 }}>
                      <Calendar
                        mode="single"
                        selected={installment.dueDate}
                        onSelect={(date) =>
                          updateInstallment(index, "dueDate", date)
                        }
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </Box>

                {installments.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete installment ${index + 1}`}
                    onClick={() => removeInstallment(index)}
                  >
                    <DeleteIcon sx={{ height: 16, width: 16 }} />
                  </Button>
                )}
              </Box>
            ))}
          </Box>

          <Box sx={{ borderRadius: 2, bgcolor: 'grey.100', p: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <span>Total Installments:</span>
              <Box component="span" sx={{ fontWeight: 500 }}>{installments.length}</Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', mt: 1 }}>
              <span>Total Amount:</span>
              <Box component="span" sx={{ fontWeight: 500 }}>
                KES{" "}
                {installments
                  .reduce((sum, inst) => sum + (Number(inst.amount) || 0), 0)
                  .toLocaleString()}
              </Box>
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button>Create Payment Plan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
