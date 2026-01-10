import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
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
import { cn } from "@/lib/utils";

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
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Payment Plan</DialogTitle>
          <DialogDescription>
            Set up an installment payment plan for a student
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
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
            </div>

            <div className="space-y-2">
              <Label htmlFor="total">Total Amount (KES)</Label>
              <Input id="total" type="number" placeholder="150000" />
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Installments</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addInstallment}
              >
                <AddIcon className="h-4 w-4 mr-2" />
                Add Installment
              </Button>
            </div>

            {installments.map((installment, index) => (
              <div key={installment.id} className="flex items-end gap-2 p-4 border rounded-lg">
                <div className="flex-1 space-y-2">
                  <Label>Installment {index + 1} Amount (KES)</Label>
                  <Input
                    type="number"
                    placeholder="50000"
                    value={installment.amount}
                    onChange={(e) =>
                      updateInstallment(index, "amount", e.target.value)
                    }
                  />
                </div>

                <div className="flex-1 space-y-2">
                  <Label>Due Date</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !installment.dueDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {installment.dueDate ? (
                          format(installment.dueDate, "PPP")
                        ) : (
                          <span>Pick a date</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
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
                </div>

                {installments.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeInstallment(index)}
                  >
                    <DeleteIcon className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-lg bg-muted p-4">
            <div className="flex justify-between text-sm">
              <span>Total Installments:</span>
              <span className="font-medium">{installments.length}</span>
            </div>
            <div className="flex justify-between text-sm mt-2">
              <span>Total Amount:</span>
              <span className="font-medium">
                KES{" "}
                {installments
                  .reduce((sum, inst) => sum + (Number(inst.amount) || 0), 0)
                  .toLocaleString()}
              </span>
            </div>
          </div>
        </div>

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
