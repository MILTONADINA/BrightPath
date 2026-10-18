import { useState } from "react";
import { useFeeStructures, useDeleteFeeStructure, useFeeStats } from "@/hooks/useFees";
import { useToast } from "@/hooks/useToast";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { EditFeeStructureDialog } from "./EditFeeStructureDialog";
import type { FeeStructure } from "@/lib/api/financial";
import { BILLING_FREQUENCIES } from "@/lib/constants/finance";
import { Box } from "@mui/material";
import { formatFeeAggregate, resolveNamedFeeCurrency } from "@/lib/fee-currency";

interface FeeStructuresTableProps {
  searchQuery: string;
}

const frequencyLabel = (value: string) =>
  BILLING_FREQUENCIES.find((f) => f.value === value)?.label ?? value;

export function FeeStructuresTable({ searchQuery }: FeeStructuresTableProps) {
  const { toast } = useToast();
  const {
    data: allFeeStructures = [],
    isLoading,
    isError,
    refetch,
  } = useFeeStructures();
  const { data: feeStats } = useFeeStats();
  const deleteFeeStructure = useDeleteFeeStructure();
  // INV-MONEY-001: fee_structures has no row currency; its unit is the tenant ledger unit.
  const feeCurrency = resolveNamedFeeCurrency(feeStats?.currency);

  const [editTarget, setEditTarget] = useState<FeeStructure | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FeeStructure | null>(null);

  // Client-side filtering
  const structures = allFeeStructures.filter((structure) => {
    if (!searchQuery) return true;
    const searchLower = searchQuery.toLowerCase();
    return structure.name.toLowerCase().includes(searchLower);
  });

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    deleteFeeStructure.mutate(target.id, {
      onSuccess: () => {
        toast({ title: `Deleted "${target.name}"` });
        setDeleteTarget(null);
      },
      onError: (error: unknown) => {
        toast({
          title: "Failed to delete fee structure",
          description:
            error instanceof Error ? error.message : "Please try again.",
          variant: "destructive",
        });
        setDeleteTarget(null);
      },
    });
  };

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} sx={{ height: 64, width: "100%" }} />
        ))}
      </Box>
    );
  }

  if (isError) {
    return (
      <EmptyState
        icon={ErrorOutlineIcon}
        title="Couldn't load fee structures"
        description="Something went wrong while fetching fee structures. Please try again."
        actionLabel="Retry"
        onAction={() => { void refetch(); }}
      />
    );
  }

  if (!structures || structures.length === 0) {
    return (
      <Box
        sx={{
          textAlign: "center",
          py: 6,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
        }}
      >
        <Box component="p" sx={{ color: "text.secondary" }}>
          No fee structures found
        </Box>
      </Box>
    );
  }

  return (
    <>
      <Box
        sx={{
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          overflow: "hidden",
        }}
      >
        <Box sx={{ overflowX: "auto" }}>
          <Table role="table" aria-label="Fee structures list">
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Frequency</TableHead>
                <TableHead>Status</TableHead>
                <TableHead sx={{ textAlign: "right" }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {structures.map((structure: FeeStructure) => (
                <TableRow key={structure.id}>
                  <TableCell sx={{ fontWeight: 500 }}>
                    {structure.name}
                  </TableCell>
                  <TableCell>
                    {formatFeeAggregate(structure.amount, feeCurrency)}
                  </TableCell>
                  <TableCell>
                    {frequencyLabel(structure.billing_frequency)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={structure.is_active ? "default" : "secondary"}>
                      {structure.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell sx={{ textAlign: "right" }}>
                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "flex-end",
                        gap: 1,
                      }}
                    >
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Edit ${structure.name}`}
                        onClick={() => setEditTarget(structure)}
                      >
                        <EditIcon
                          sx={{ height: 16, width: 16 }}
                          aria-hidden="true"
                        />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete ${structure.name}`}
                        onClick={() => setDeleteTarget(structure)}
                      >
                        <DeleteIcon
                          sx={{ height: 16, width: 16 }}
                          aria-hidden="true"
                        />
                      </Button>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Box>

      <EditFeeStructureDialog
        open={!!editTarget}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
        feeStructure={editTarget}
        feeCurrency={feeCurrency}
      />

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete fee structure?</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogDescription>
            This will deactivate "{deleteTarget?.name}". Students already
            assigned this fee keep their existing invoices.
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteFeeStructure.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleteFeeStructure.isPending}
            >
              {deleteFeeStructure.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
