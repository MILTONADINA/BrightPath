import { useRef, useState } from "react";
import { toast } from "sonner";
import { Box } from "@mui/material";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { useApplyCreditNote, useCreditNotes } from "@/hooks/usePayments";
import {
  compareExactMoney,
  normalizeExactMoney,
  subtractExactMoney,
} from "@/lib/exact-money";
import {
  formatStoredFeeMoney,
  resolveStoredFeeCurrency,
} from "@/lib/fee-currency";

interface CreditInvoice {
  id: string;
  invoice_number: string;
  status: string;
  currency?: string | null;
  total_amount: string;
  paid_amount: string;
  balance?: string | null;
}

interface CreditNotesCardProps {
  studentId: string;
  invoices: CreditInvoice[];
}

interface RedemptionDraft {
  invoiceId: string;
  amount: string;
}

const PAYABLE_STATUSES = new Set(["pending", "partial", "overdue"]);

function outstanding(invoice: CreditInvoice): string | null {
  // invoices.balance is a one-time DB default, not a generated column; later
  // amount_paid increments do not update it. Derive the live payable amount
  // from the two authoritative ledger fields on every render.
  return subtractExactMoney(invoice.total_amount, invoice.paid_amount);
}

function hasMatchingStoredCurrency(left: unknown, right: unknown): boolean {
  const leftCurrency = resolveStoredFeeCurrency(left);
  const rightCurrency = resolveStoredFeeCurrency(right);
  return leftCurrency !== null && leftCurrency === rightCurrency;
}

export function CreditNotesCard({ studentId, invoices }: CreditNotesCardProps) {
  const {
    data: notes = [],
    isLoading,
    isError,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    loadMoreError,
    restartFromFirstPage,
    snapshotConflict,
  } = useCreditNotes(studentId);
  const applyCredit = useApplyCreditNote(studentId);
  const [drafts, setDrafts] = useState<Record<string, RedemptionDraft>>({});
  const operationIds = useRef(new Map<string, string>());

  const payableInvoices = invoices.filter((invoice) => {
    const balance = outstanding(invoice);
    return (
      PAYABLE_STATUSES.has(invoice.status) &&
      balance !== null &&
      compareExactMoney(balance, "0.00") === 1
    );
  });

  const updateDraft = (noteId: string, update: Partial<RedemptionDraft>) => {
    setDrafts((current) => ({
      ...current,
      [noteId]: {
        invoiceId: current[noteId]?.invoiceId ?? "",
        amount: current[noteId]?.amount ?? "",
        ...update,
      },
    }));
  };

  const redeem = async (note: (typeof notes)[number]) => {
    const draft = drafts[note.id];
    const amount = normalizeExactMoney(draft?.amount);
    const invoice = payableInvoices.find(({ id }) => id === draft?.invoiceId);
    if (!invoice || amount === null) {
      toast.error("Choose an invoice and enter an exact credit amount");
      return;
    }
    const balance = outstanding(invoice);
    if (
      !hasMatchingStoredCurrency(invoice.currency, note.currency) ||
      balance === null ||
      compareExactMoney(amount, "0.00") !== 1 ||
      compareExactMoney(amount, note.remaining_balance) === 1 ||
      compareExactMoney(amount, balance) === 1
    ) {
      toast.error("Credit amount must fit both the credit note and invoice balance");
      return;
    }

    const logicalRequest = `${note.id}:${invoice.id}:${amount}`;
    const clientRequestId =
      operationIds.current.get(logicalRequest) ?? crypto.randomUUID();
    operationIds.current.set(logicalRequest, clientRequestId);
    try {
      await applyCredit.mutateAsync({
        creditNoteId: note.id,
        invoiceId: invoice.id,
        amount,
        clientRequestId,
      });
      operationIds.current.delete(logicalRequest);
      setDrafts((current) => ({ ...current, [note.id]: { invoiceId: "", amount: "" } }));
      toast.success("Credit note applied");
    } catch (applyError) {
      toast.error(
        applyError instanceof Error ? applyError.message : "Credit note could not be applied",
      );
    }
  };

  return (
    <Card>
      <CardHeader><CardTitle>Available Credit Notes</CardTitle></CardHeader>
      <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {snapshotConflict && (
          <Box role="alert" sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 1, color: "warning.main" }}>
            <Box component="span">Credit notes changed while loading. Previously loaded credits are hidden until the list restarts.</Box>
            <Button variant="outline" onClick={() => void restartFromFirstPage()}>
              Restart credit notes
            </Button>
          </Box>
        )}
        {!snapshotConflict && isLoading && <Box sx={{ color: "text.secondary" }}>Loading credit notes…</Box>}
        {!snapshotConflict && isError && error && <Box role="alert" sx={{ color: "error.main" }}>Credit notes could not be loaded.</Box>}
        {!snapshotConflict && !isLoading && !isError && notes.length === 0 && (
          <Box sx={{ color: "text.secondary" }}>No available credit notes</Box>
        )}
        {!snapshotConflict && notes.map((note) => {
          const compatible = payableInvoices.filter(
            (invoice) => hasMatchingStoredCurrency(invoice.currency, note.currency),
          );
          const draft = drafts[note.id] ?? { invoiceId: "", amount: "" };
          return (
            <Box key={note.id} sx={{ display: "grid", gap: 1.5, p: 2, border: 1, borderColor: "divider", borderRadius: 1 }}>
              <Box sx={{ fontWeight: 600 }}>
                {formatStoredFeeMoney(note.remaining_balance, note.currency)} available
              </Box>
              <Label htmlFor={`credit-invoice-${note.id}`}>Apply to invoice</Label>
              <Select value={draft.invoiceId} onValueChange={(invoiceId) => updateDraft(note.id, { invoiceId })}>
                <SelectTrigger id={`credit-invoice-${note.id}`}><SelectValue placeholder="Choose an unpaid invoice" /></SelectTrigger>
                <SelectContent>
                  {compatible.map((invoice) => (
                    <SelectItem key={invoice.id} value={invoice.id}>
                      {invoice.invoice_number} — {formatStoredFeeMoney(outstanding(invoice), invoice.currency)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Label htmlFor={`credit-amount-${note.id}`}>Amount</Label>
              <Input
                id={`credit-amount-${note.id}`}
                inputMode="decimal"
                value={draft.amount}
                onChange={(event) => updateDraft(note.id, { amount: event.target.value })}
                placeholder={note.remaining_balance}
              />
              <Button
                onClick={() => void redeem(note)}
                disabled={applyCredit.isPending || compatible.length === 0}
              >
                {applyCredit.isPending ? "Applying…" : "Apply Credit"}
              </Button>
            </Box>
          );
        })}
        {!snapshotConflict && loadMoreError ? (
          <Box role="alert" sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, color: "error.main" }}>
            <Box component="span">Could not load older credit notes. Credits already loaded remain available.</Box>
            <Button onClick={() => void fetchNextPage()} disabled={isFetchingNextPage} variant="outline">
              {isFetchingNextPage ? "Retrying…" : "Retry older credits"}
            </Button>
          </Box>
        ) : !snapshotConflict && hasNextPage ? (
          <Box sx={{ display: "flex", justifyContent: "center" }}>
            <Button onClick={() => void fetchNextPage()} disabled={isFetchingNextPage} variant="outline">
              {isFetchingNextPage ? "Loading older credits…" : "Load older credits"}
            </Button>
          </Box>
        ) : null}
      </CardContent>
    </Card>
  );
}
