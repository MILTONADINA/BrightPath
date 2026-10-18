import { useState, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchTrades, createTrade, updateTrade, deleteTrade,
  Trade, CreateTradePayload, UpdateTradePayload,
} from "@/lib/api/tvet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import BuildIcon from "@mui/icons-material/Build";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";
import { TradeFormDialog, DeleteTradeDialog } from "./TradeFormDialog";
import { TradeTable } from "./TradeTable";

const CODE_PATTERN = /^[A-Z0-9]+$/;
const QUERY_STALE_TIME = 5 * 60 * 1000;

interface TradeFormData {
  name: string;
  code: string;
  trade_category: string;
}

interface FormErrors {
  name?: string;
  code?: string;
}

export function TradeList() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [editingTrade, setEditingTrade] = useState<Trade | null>(null);
  const [formData, setFormData] = useState<TradeFormData>({ name: "", code: "", trade_category: "" });
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  const tenantId = profile?.tenant_id;

  const { data: trades = [], isLoading, isError, error } = useQuery({
    queryKey: ["tvet-trades", tenantId],
    queryFn: async () => { if (!tenantId) return []; return fetchTrades(); },
    enabled: !!tenantId,
    staleTime: QUERY_STALE_TIME,
    retry: 2,
  });

  const pendingDeleteTrade = useMemo(() =>
    trades?.find((t: Trade) => t.id === pendingDeleteId),
    [trades, pendingDeleteId]
  );

  const validateForm = useCallback((data: TradeFormData): FormErrors => {
    const errors: FormErrors = {};
    const trimmedName = data.name.trim();
    const trimmedCode = data.code.trim();
    if (!trimmedName) errors.name = "Trade name is required";
    else if (trimmedName.length < 3) errors.name = "Trade name must be at least 3 characters";
    if (!trimmedCode) errors.code = "Code is required";
    else if (!CODE_PATTERN.test(trimmedCode)) errors.code = "Code must contain only uppercase letters and numbers";
    else if (trimmedCode.length < 2) errors.code = "Code must be at least 2 characters";
    return errors;
  }, []);

  const createMutation = useMutation({
    mutationFn: async (data: TradeFormData) => {
      if (!tenantId) throw new Error("No tenant context");
      const payload: CreateTradePayload = { name: data.name.trim(), code: data.code.trim().toUpperCase(), trade_category: data.trade_category.trim() || undefined };
      return createTrade(payload);
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["tvet-trades", tenantId] }); toast.success("Trade created successfully"); closeDialog(); },
    onError: (error: Error) => { prodConsole.error("Error creating trade:", error); toast.error(error.message.includes("duplicate") || error.message.includes("already exists") ? "A trade with this code already exists" : "Failed to create trade. Please try again."); },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: TradeFormData & { id: string }) => {
      if (!tenantId) throw new Error("No tenant context");
      const payload: UpdateTradePayload = { name: data.name.trim(), code: data.code.trim().toUpperCase(), trade_category: data.trade_category.trim() || undefined };
      return updateTrade(id, payload);
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["tvet-trades", tenantId] }); toast.success("Trade updated successfully"); closeDialog(); },
    onError: (error: Error) => { prodConsole.error("Error updating trade:", error); toast.error(error.message.includes("duplicate") || error.message.includes("already exists") ? "A trade with this code already exists" : "Failed to update trade. Please try again."); },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => { if (!tenantId) throw new Error("No tenant context"); return deleteTrade(id); },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["tvet-trades", tenantId] }); toast.success("Trade deleted successfully"); setDeleteDialogOpen(false); setPendingDeleteId(null); },
    onError: (error: Error) => { prodConsole.error("Error deleting trade:", error); toast.error(error.message.includes("placements") ? "Cannot delete trade with active placements. Remove them first." : "Failed to delete trade. Please try again."); },
  });

  const closeDialog = useCallback(() => { setIsDialogOpen(false); setEditingTrade(null); setFormData({ name: "", code: "", trade_category: "" }); setFormErrors({}); }, []);

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateForm(formData);
    if (Object.keys(errors).length > 0) { setFormErrors(errors); return; }
    setFormErrors({});
    if (editingTrade) updateMutation.mutate({ id: editingTrade.id, ...formData });
    else createMutation.mutate(formData);
  }, [formData, editingTrade, validateForm, createMutation, updateMutation]);

  const handleInputChange = useCallback((field: keyof TradeFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (formErrors[field as keyof FormErrors]) setFormErrors(prev => ({ ...prev, [field]: undefined }));
  }, [formErrors]);

  const openEdit = useCallback((trade: Trade) => {
    setEditingTrade(trade);
    setFormData({ name: trade.name, code: trade.code, trade_category: trade.trade_category || "" });
    setFormErrors({});
    setIsDialogOpen(true);
  }, []);

  const openCreate = useCallback(() => { setEditingTrade(null); setFormData({ name: "", code: "", trade_category: "" }); setFormErrors({}); }, []);

  if (isLoading) return <Card><CardContent sx={{ py: 4 }}><Box sx={{ textAlign: 'center', color: 'text.secondary' }}>Loading trades...</Box></CardContent></Card>;
  if (isError) return <Card><CardContent sx={{ py: 4 }}><Alert variant="destructive"><ErrorOutlineIcon sx={{ height: 16, width: 16 }} /><AlertDescription>Failed to load trades: {error instanceof Error ? error.message : "Unknown error"}</AlertDescription></Alert></CardContent></Card>;

  const isMutating = createMutation.isPending || updateMutation.isPending;

  return (
    <Card>
      <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <BuildIcon sx={{ height: 20, width: 20 }} />
          Trade Departments
        </CardTitle>
        <TradeFormDialog
          isOpen={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          editingTradeName={editingTrade?.name || null}
          formData={formData}
          formErrors={formErrors}
          isMutating={isMutating}
          onOpenCreate={openCreate}
          onSubmit={handleSubmit}
          onInputChange={handleInputChange}
          onClose={closeDialog}
        />
      </CardHeader>
      <CardContent>
        <TradeTable trades={trades} onEdit={openEdit} onDelete={(id) => { setPendingDeleteId(id); setDeleteDialogOpen(true); }} />
      </CardContent>
      <DeleteTradeDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        tradeName={pendingDeleteTrade?.name || "this trade"}
        isDeleting={deleteMutation.isPending}
        onConfirm={() => { if (pendingDeleteId) deleteMutation.mutate(pendingDeleteId); }}
      />
    </Card>
  );
}
