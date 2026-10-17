import { useState } from "react";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateInvoice, useFeeProfiles } from "@/hooks/useFees";
import { useStudents } from "@/hooks/useStudents";
import { useTerms } from "@/hooks/useAcademicData";
import type { InvoiceItemInput } from "@/hooks/useFees";
import { useInvoiceCurrency } from "@/hooks/useInvoiceCurrency";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import { isExactMoney, isExactMoneyAtLeast, normalizeExactMoney, sumExactMoney } from "@/lib/exact-money";
import { tenantInvoiceIssueDate } from "@/components/finance/invoice-issue-date";

interface FeeProfile {
  id: string;
  name: string;
  amount: string;
}

interface CreateInvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}
export function CreateInvoiceDialog({ open, onOpenChange }: CreateInvoiceDialogProps) {
  const createInvoiceMut = useCreateInvoice();
  const isCreating = createInvoiceMut.isPending;
  const { data: students } = useStudents();
  const { data: terms } = useTerms();
  // useFeeProfiles aliases useFeeStructures (query hook); list is under `data` not `feeStructures` (R74 #10)
  const { data: feeProfiles } = useFeeProfiles();
  const { currency, isCurrencyLoading, currencyError } = useInvoiceCurrency(open);
  const { locale, isLoading: isTenantConfigLoading } = useTenantConfig();
  const usableCurrency = currencyError || isCurrencyLoading ? undefined : currency;
  const [formData, setFormData] = useState({
    student_id: "",
    term_id: "",
    due_date: "",
    notes: "",
  });
  // INV-MONEY-002: InvoiceItemDto.amount/unit_price are @IsExactMoney, so the
  // item amount is held as the user's typed decimal STRING all the way to the
  // request body — a float round-trip could not represent it exactly.
  type InvoiceItem = { description: string; amount: string; fee_profile_id?: string; id: string };
  const [items, setItems] = useState<InvoiceItem[]>([{ description: "", amount: "", id: crypto.randomUUID() }]);
  const addItem = () => setItems([...items, { description: "", amount: "", id: crypto.randomUUID() }]);
  const removeItem = (index: number) => setItems(items.filter((_, i) => i !== index));
  // Functional updater so chained calls in one handler compose (applyFeeProfile
  // writes description+amount+fee_profile_id back-to-back). R-fees stale-closure.
  const updateItem = (index: number, field: string, value: string | undefined) =>
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, [field]: value } : it)));
  const applyFeeProfile = (index: number, profileId: string) => {
    const profile = feeProfiles?.find((p: FeeProfile) => p.id === profileId);
    if (profile) { updateItem(index, "description", profile.name); updateItem(index, "amount", normalizeExactMoney(profile.amount) ?? ""); updateItem(index, "fee_profile_id", profileId); }
  };

  // Totals are summed in integer MINOR UNITS, never with `+` over floats. A
  // blank line counts as 0 for the running preview; null (→ "Amount
  // unavailable") only when a line is not exactly representable, so the dialog
  // never previews a rounded figure. Submit additionally requires every line to
  // be a real amount — InvoiceItemDto.amount is @IsExactMoney with min 0.01.
  const itemAmounts = items.map((item) => (item.amount.trim() === "" ? "0" : item.amount));
  const itemsTotal = itemAmounts.every((amount) => isExactMoney(amount)) ? sumExactMoney(itemAmounts) : null;
  const itemAmountsValid = items.every((item) => isExactMoneyAtLeast(item.amount, "0.01"));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // academic_year_id is a REQUIRED @IsUUID on CreateInvoiceWithItemsDto; resolve
    // it from the selected term row (terms carry their academic_year_id).
    const selectedTerm = terms?.find((t) => t.id === formData.term_id);
    if (!usableCurrency || isTenantConfigLoading || !formData.student_id || !formData.term_id || !selectedTerm?.academic_year_id || !formData.due_date || items.length === 0 || itemsTotal === null || !itemAmountsValid) return;
    const formattedItems: InvoiceItemInput[] = items.map(item => ({
      description: item.description, amount: item.amount,
      fee_profile_id: item.fee_profile_id, quantity: 1, unit_price: item.amount
    }));

    // invoice_number/academic_year_id/issue_date are DTO-required; top-level
    // `description` isn't whitelisted (maps to `notes`); client_request_id is the
    // idempotency key so a double-submit returns the existing invoice.
    createInvoiceMut.mutate({
      student_id: formData.student_id,
      invoice_number: `INV-${Date.now()}`,
      academic_year_id: selectedTerm.academic_year_id,
      term_id: formData.term_id,
      issue_date: tenantInvoiceIssueDate(locale.timezone),
      due_date: formData.due_date,
      notes: formData.notes,
      client_request_id: crypto.randomUUID(),
      items: formattedItems,
      total_amount: itemsTotal,
    }, {
      onSuccess: async () => {
        setFormData({ student_id: "", term_id: "", due_date: "", notes: "" });
        setItems([{ description: "", amount: "", id: crypto.randomUUID() }]);
        onOpenChange(false);
      }
    });
  };

  const currentTerm = terms?.find((t) => t.is_current);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '3xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Create Invoice</DialogTitle>
          <DialogDescription>
            {currencyError ? "Invoice currency unavailable. Close and reopen to retry." :
              isCurrencyLoading ? "Loading invoice currency..." :
                "Generate a new invoice for a student with fee items"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="student_id">Student *</Label>
                <Select
                  value={formData.student_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, student_id: value })
                  }
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select student" />
                  </SelectTrigger>
                  <SelectContent>
                    {students?.map((student) => {
                      const studentName = student.profiles?.full_name || 
                        `${student.first_name} ${student.last_name}`.trim() || 
                        student.admission_number;
                      return (
                        <SelectItem key={student.id} value={student.id}>
                          {studentName} ({student.admission_number})
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="term_id">Term *</Label>
                <Select
                  value={formData.term_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, term_id: value })
                  }
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder={currentTerm?.name || "Select term"} />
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
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="due_date">Due Date *</Label>
              <Input
                id="due_date"
                type="date"
                value={formData.due_date}
                onChange={(e) =>
                  setFormData({ ...formData, due_date: e.target.value })
                }
                required
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Label>Invoice Items *</Label>
                <Button type="button" variant="outline" size="sm" onClick={addItem}>
                  <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Add Item
                </Button>
              </Box>

              {items.map((item, index) => (
                <Box key={item.id} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5 }}>
                  <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Select
                      value={item.fee_profile_id || ""}
                      onValueChange={(value) => {
                        if (value !== "manual") {
                          applyFeeProfile(index, value);
                          return;
                        }
                        setItems((prev) => prev.map((current, itemIndex) => itemIndex === index
                          ? { ...current, fee_profile_id: undefined, description: "", amount: "" } : current));
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select fee profile or enter manually" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="manual">Manual Entry</SelectItem>
                        {feeProfiles?.map((profile: FeeProfile) => (
                          <SelectItem key={profile.id} value={profile.id}>
                            {profile.name} ({formatStoredFeeMoney(profile.amount, usableCurrency)})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Input
                      placeholder="Description (e.g., Tuition Fee)"
                      value={item.description}
                      onChange={(e) => updateItem(index, "description", e.target.value)}
                      required
                    />
                    <Input
                      type="number"
                      placeholder={`Amount (${usableCurrency || "currency unavailable"})`}
                      min="0"
                      step="0.01"
                      value={item.amount}
                      onChange={(e) => updateItem(index, "amount", e.target.value)}
                      required
                    />
                  </Box>

                  {items.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Delete item"
                      onClick={() => removeItem(index)}
                    >
                      <DeleteIcon sx={{ height: 16, width: 16 }} />
                    </Button>
                  )}
                </Box>
              ))}

              <Box sx={{ display: 'flex', justifyContent: 'flex-end', borderTop: 1, borderColor: 'divider', pt: 2 }}>
                <Box sx={{ textAlign: 'right' }}>
                  <Box component="p" sx={{  fontSize: '0.875rem' ,  color: 'text.secondary'  }}>Total Amount</Box>
                  <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                    {formatStoredFeeMoney(itemsTotal, usableCurrency)}
                  </Box>
                </Box>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Input
                id="notes"
                placeholder="Additional notes or instructions"
                value={formData.notes}
                onChange={(e) =>
                  setFormData({ ...formData, notes: e.target.value })
                }
              />
            </Box>

          </Box>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isCreating || !usableCurrency || itemsTotal === null}>
              {isCreating ? "Creating..." : "Create Invoice"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
