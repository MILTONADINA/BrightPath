import { useState, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchTrades,
  createTrade,
  updateTrade,
  deleteTrade,
  Trade,
  CreateTradePayload,
  UpdateTradePayload,
} from "@/lib/api/tvet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import BuildIcon from "@mui/icons-material/Build";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";

// Constants
const MAX_CODE_LENGTH = 10;
const CODE_PATTERN = /^[A-Z0-9]+$/;
const QUERY_STALE_TIME = 5 * 60 * 1000; // 5 minutes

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

  // Query: Fetch trades via backend API
  const { data: trades = [], isLoading, isError, error } = useQuery({
    queryKey: ["tvet-trades", tenantId],
    queryFn: async () => {
      if (!tenantId) return [];
      return fetchTrades();
    },
    enabled: !!tenantId,
    staleTime: QUERY_STALE_TIME,
    retry: 2
  });

  // Memoized pending delete trade for showing in dialog
  const pendingDeleteTrade = useMemo(() => 
    trades?.find((t: Trade) => t.id === pendingDeleteId),
    [trades, pendingDeleteId]
  );

  // Validation function
  const validateForm = useCallback((data: TradeFormData): FormErrors => {
    const errors: FormErrors = {};
    
    const trimmedName = data.name.trim();
    const trimmedCode = data.code.trim();
    
    if (!trimmedName) {
      errors.name = "Trade name is required";
    } else if (trimmedName.length < 3) {
      errors.name = "Trade name must be at least 3 characters";
    }
    
    if (!trimmedCode) {
      errors.code = "Code is required";
    } else if (!CODE_PATTERN.test(trimmedCode)) {
      errors.code = "Code must contain only uppercase letters and numbers";
    } else if (trimmedCode.length < 2) {
      errors.code = "Code must be at least 2 characters";
    }
    
    return errors;
  }, []);

  // Mutation: Create trade via backend API
  const createMutation = useMutation({
    mutationFn: async (data: TradeFormData) => {
      if (!tenantId) throw new Error("No tenant context");
      
      const payload: CreateTradePayload = {
        name: data.name.trim(),
        code: data.code.trim().toUpperCase(),
        trade_category: data.trade_category.trim() || undefined
      };
      
      return createTrade(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tvet-trades", tenantId] });
      toast.success("Trade created successfully");
      closeDialog();
    },
    onError: (error: Error) => {
      prodConsole.error("Error creating trade:", error);
      const message = error.message.includes("duplicate") || error.message.includes("already exists")
        ? "A trade with this code already exists"
        : "Failed to create trade. Please try again.";
      toast.error(message);
    }
  });

  // Mutation: Update trade via backend API
  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: TradeFormData & { id: string }) => {
      if (!tenantId) throw new Error("No tenant context");
      
      const payload: UpdateTradePayload = {
        name: data.name.trim(),
        code: data.code.trim().toUpperCase(),
        trade_category: data.trade_category.trim() || undefined
      };
      
      return updateTrade(id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tvet-trades", tenantId] });
      toast.success("Trade updated successfully");
      closeDialog();
    },
    onError: (error: Error) => {
      prodConsole.error("Error updating trade:", error);
      const message = error.message.includes("duplicate") || error.message.includes("already exists")
        ? "A trade with this code already exists"
        : "Failed to update trade. Please try again.";
      toast.error(message);
    }
  });

  // Mutation: Delete trade via backend API
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!tenantId) throw new Error("No tenant context");
      return deleteTrade(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tvet-trades", tenantId] });
      toast.success("Trade deleted successfully");
      setDeleteDialogOpen(false);
      setPendingDeleteId(null);
    },
    onError: (error: Error) => {
      prodConsole.error("Error deleting trade:", error);
      const message = error.message.includes("placements")
        ? "Cannot delete trade with active placements. Remove them first."
        : "Failed to delete trade. Please try again.";
      toast.error(message);
    }
  });

  // Handlers
  const closeDialog = useCallback(() => {
    setIsDialogOpen(false);
    setEditingTrade(null);
    setFormData({ name: "", code: "", trade_category: "" });
    setFormErrors({});
  }, []);

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    
    const errors = validateForm(formData);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    
    setFormErrors({});
    
    if (editingTrade) {
      updateMutation.mutate({ id: editingTrade.id, ...formData });
    } else {
      createMutation.mutate(formData);
    }
  }, [formData, editingTrade, validateForm, createMutation, updateMutation]);

  const handleDeleteClick = useCallback((id: string) => {
    setPendingDeleteId(id);
    setDeleteDialogOpen(true);
  }, []);

  const confirmDelete = useCallback(() => {
    if (pendingDeleteId) {
      deleteMutation.mutate(pendingDeleteId);
    }
  }, [pendingDeleteId, deleteMutation]);

  const openEdit = useCallback((trade: Trade) => {
    setEditingTrade(trade);
    setFormData({ 
      name: trade.name, 
      code: trade.code, 
      trade_category: trade.trade_category || "" 
    });
    setFormErrors({});
    setIsDialogOpen(true);
  }, []);

  const openCreate = useCallback(() => {
    setEditingTrade(null);
    setFormData({ name: "", code: "", trade_category: "" });
    setFormErrors({});
  }, []);

  const handleInputChange = useCallback((field: keyof TradeFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (formErrors[field as keyof FormErrors]) {
      setFormErrors(prev => ({ ...prev, [field]: undefined }));
    }
  }, [formErrors]);

  // Loading state
  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ py: 4 }}>
          <Box sx={{ textAlign: 'center', color: 'text.secondary' }}>Loading trades...</Box>
        </CardContent>
      </Card>
    );
  }

  // Error state
  if (isError) {
    return (
      <Card>
        <CardContent sx={{ py: 4 }}>
          <Alert variant="destructive">
            <ErrorOutlineIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Failed to load trades: {error instanceof Error ? error.message : "Unknown error"}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const isMutating = createMutation.isPending || updateMutation.isPending;

  return (
    <Card>
      <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <BuildIcon sx={{ height: 20, width: 20 }} />
          Trade Departments
        </CardTitle>
        <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) closeDialog(); else setIsDialogOpen(true); }}>
          <DialogTrigger asChild>
            <Button onClick={openCreate}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Add Trade
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingTrade ? "Edit Trade" : "Add New Trade"}</DialogTitle>
            </DialogHeader>
            <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="trade-name">Trade Name</Label>
                <Input 
                  id="trade-name" 
                  value={formData.name} 
                  onChange={e => handleInputChange("name", e.target.value)} 
                  placeholder="e.g., Electrical Installation"
                  aria-invalid={!!formErrors.name}
                  aria-describedby={formErrors.name ? "name-error" : undefined}
                />
                {formErrors.name && (
                  <Box component="p" id="name-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                    {formErrors.name}
                  </Box>
                )}
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="trade-code">Code</Label>
                <Input 
                  id="trade-code" 
                  value={formData.code} 
                  onChange={e => handleInputChange("code", e.target.value.toUpperCase())} 
                  placeholder="e.g., EI"
                  maxLength={MAX_CODE_LENGTH}
                  aria-invalid={!!formErrors.code}
                  aria-describedby={formErrors.code ? "code-error" : undefined}
                />
                {formErrors.code && (
                  <Box component="p" id="code-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                    {formErrors.code}
                  </Box>
                )}
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="trade-category">Category (Optional)</Label>
                <Input 
                  id="trade-category" 
                  value={formData.trade_category} 
                  onChange={e => handleInputChange("trade_category", e.target.value)} 
                  placeholder="e.g., Construction, Manufacturing"
                />
              </Box>
              <Button 
                type="submit" 
                sx={{ width: '100%' }}
                disabled={isMutating}
              >
                {isMutating ? "Saving..." : (editingTrade ? "Update Trade" : "Create Trade")}
              </Button>
            </Box>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Status</TableHead>
              <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {trades.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
                  No trades found. Create one to get started.
                </TableCell>
              </TableRow>
            ) : (
              trades.map((trade: Trade) => (
                <TableRow key={trade.id}>
                  <TableCell sx={{ fontWeight: 500 }}>{trade.code}</TableCell>
                  <TableCell>{trade.name}</TableCell>
                  <TableCell>{trade.trade_category || "-"}</TableCell>
                  <TableCell>
                    <Badge variant={trade.is_active ? "default" : "secondary"}>
                      {trade.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => openEdit(trade)}
                      aria-label={`Edit ${trade.name}`}
                    >
                      <EditIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => handleDeleteClick(trade.id)}
                      aria-label={`Delete ${trade.name}`}
                    >
                      <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{pendingDeleteTrade?.name || "this trade"}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setDeleteDialogOpen(false)}
              aria-label="Cancel deletion"
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={confirmDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Trade"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
