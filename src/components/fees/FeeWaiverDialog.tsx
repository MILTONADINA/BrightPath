import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { HandCoins, Save } from "lucide-react";

type WaiverType = "partial" | "full";

interface FeeWaiverDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId?: string;
  studentName?: string;
  totalAmount?: number;
}

export function FeeWaiverDialog({
  open,
  onOpenChange,
  invoiceId,
  studentName,
  totalAmount = 0,
}: FeeWaiverDialogProps) {
  const { toast } = useToast();
  const [waiverType, setWaiverType] = useState<WaiverType>("partial");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  const handleSubmit = () => {
    if (!reason.trim()) {
      toast({
        title: "Reason required",
        description: "Please provide a reason for the waiver",
        variant: "destructive",
      });
      return;
    }

    if (waiverType === "partial" && !amount) {
      toast({
        title: "Amount required",
        description: "Please specify the waiver amount",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Waiver applied",
      description: `Fee waiver has been applied for ${studentName}`,
    });

    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HandCoins className="h-5 w-5" />
            Apply Fee Waiver
          </DialogTitle>
          <DialogDescription>
            Grant a fee waiver or reduction for {studentName}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="waiver-type">Waiver Type</Label>
            <Select value={waiverType} onValueChange={(v) => setWaiverType(v as WaiverType)}>
              <SelectTrigger id="waiver-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="partial">Partial Waiver</SelectItem>
                <SelectItem value="full">Full Waiver</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {waiverType === "partial" && (
            <div className="space-y-2">
              <Label htmlFor="amount">Waiver Amount</Label>
              <Input
                id="amount"
                type="number"
                placeholder="Enter amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                max={totalAmount}
              />
              <p className="text-xs text-muted-foreground">
                Maximum: KES {totalAmount.toLocaleString()}
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="reason">Reason for Waiver</Label>
            <Textarea
              id="reason"
              placeholder="Provide a detailed reason for this waiver..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
            />
          </div>

          <div className="p-3 bg-muted rounded-lg">
            <p className="text-sm font-medium">Summary</p>
            <div className="mt-2 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Original Amount:</span>
                <span className="font-medium">KES {totalAmount.toLocaleString()}</span>
              </div>
              {waiverType === "partial" && amount && (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Waiver Amount:</span>
                    <span className="font-medium text-destructive">
                      - KES {Number(amount).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t">
                    <span className="font-semibold">New Amount:</span>
                    <span className="font-bold">
                      KES {(totalAmount - Number(amount)).toLocaleString()}
                    </span>
                  </div>
                </>
              )}
              {waiverType === "full" && (
                <div className="flex justify-between pt-2 border-t">
                  <span className="font-semibold">New Amount:</span>
                  <span className="font-bold">KES 0</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit}>
            <Save className="mr-2 h-4 w-4" />
            Apply Waiver
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}